#define _GNU_SOURCE
#include <errno.h>
#include <inttypes.h>
#include <pthread.h>
#include <stdint.h>
#include <stdatomic.h>
#include <stddef.h>
#include <stdalign.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <sys/syscall.h>
#include <time.h>
#include <unistd.h>

/* Bounded, standalone native probes. All output is machine-readable JSON.
   Timing is observed for this process only, never inferred from model time. */
static uint64_t ticks(clockid_t c) {
    struct timespec t;
    if (clock_gettime(c, &t)) { perror("clock_gettime"); exit(1); }
    return (uint64_t)t.tv_sec*1000000000 + (uint64_t)t.tv_nsec;
}
static uint64_t now(void) { return ticks(CLOCK_MONOTONIC); }
static uint64_t cpu(void) { return ticks(CLOCK_THREAD_CPUTIME_ID); }
static long faults(void) {
    struct rusage r;
    if (getrusage(RUSAGE_SELF, &r)) {perror("getrusage"); exit(1);}
    return r.ru_minflt;
}
static uint32_t checksum(unsigned n) {
    uint32_t sum=0;
    for(unsigned i=0;i<n;i++) sum += i % 17u;
    return sum;
}
static int clock_probe(unsigned n) {
    uint64_t best=UINT64_MAX, min_bracket=UINT64_MAX, before=now();
    for(int i=0;i<256;i++) {
        uint64_t a=now(), b=now(), d=b-a;
        if(d>0 && d<best) best=d;
        if(d<min_bracket) min_bracket=d;
        if(a>before && a-before<best) best=a-before;
        before=b;
    }
    volatile uint32_t sum=0;
    uint64_t a=now();
    for(unsigned i=0;i<n;i++) sum+=i%17u;
    uint64_t elapsed=now()-a;
    if(sum!=checksum(n)) return 3;
    printf("{\"operations\":%u,\"checksum\":%u,\"min_positive_step_ns\":",n,(uint32_t)sum);
    if(best==UINT64_MAX) printf("null"); else printf("%" PRIu64,best);
    printf(",\"min_empty_bracket_ns\":%" PRIu64 ",\"batch_ns\":%" PRIu64 "}\n",min_bracket,elapsed);
    return 0;
}
static int checksum_probe(unsigned n) {
    uint64_t a=now(),c=cpu();
    volatile uint32_t sum=checksum(n);
    uint64_t elapsed=now()-a, cp=cpu()-c;
    if(sum!=checksum(n)) return 3;
    printf("{\"records\":%u,\"checksum\":%u,\"elapsed_ns\":%" PRIu64 ",\"thread_cpu_ns\":%" PRIu64 "}\n",n,(uint32_t)sum,elapsed,cp);
    return 0;
}
static int cpu_probe(unsigned n) {
    /* Four independent accumulators and one serial accumulator, equal sums
       modulo 2^32. Compiler may vectorize or transform either loop. */
    size_t count=(size_t)n*4096;
    uint32_t *data=malloc(count*sizeof(*data));
    if(!data)return 2;
    for(size_t i=0;i<count;i++)data[i]=(uint32_t)((i*17u+23u)%251u);
    uint64_t a=now(),ac=cpu();
    uint32_t dep=0;
    for(size_t i=0;i<count;i++) dep+=data[i];
    uint64_t ca=cpu()-ac, ta=now()-a;
    uint32_t x=0,y=0,z=0,w=0;
    a=now();ac=cpu();
    for(size_t i=0;i<count;i+=4){x+=data[i];y+=data[i+1];z+=data[i+2];w+=data[i+3];}
    uint32_t independent=x+y+z+w;
    uint64_t cb=cpu()-ac,tb=now()-a;
    free(data);
    if(dep!=independent)return 3;
    printf("{\"records\":%u,\"elements\":%zu,\"checksum\":%u,\"dependent_ns\":%" PRIu64 ",\"independent_ns\":%" PRIu64 ",\"dependent_cpu_ns\":%" PRIu64 ",\"independent_cpu_ns\":%" PRIu64 "}\n",n,count,dep,ta,tb,ca,cb);
    return 0;
}
static int memory_probe(unsigned n) {
    long page=sysconf(_SC_PAGESIZE);
    if(page<=0 || page>65536)return 2;
    size_t size=(size_t)n*(size_t)page;
    if(size<2048)return 2;
    long f0=faults();uint64_t a=now();
    unsigned char *p=mmap(NULL,size,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);
    if(p==MAP_FAILED){perror("mmap");return 2;}
    uint64_t allocation=now()-a;long f1=faults();
    a=now();
    volatile unsigned char *mem=p;
    for(size_t i=0;i<size;i+=(size_t)page)mem[i]=1;
    uint64_t first=now()-a;long f2=faults();a=now();
    unsigned sum=0;
    for(size_t i=0;i<size;i+=(size_t)page)sum+=mem[i];
    uint64_t repeat=now()-a;long f3=faults();
    /* Equal 32 useful byte reads, different address strides. */
    for(size_t i=0;i<size;i++)mem[i]=(unsigned char)(i%256);
    a=now();unsigned s1=0,s64=0;
    for(size_t i=0;i<32;i++)s1+=mem[i];
    uint64_t stride1=now()-a;a=now();
    for(size_t i=0;i<32;i++)s64+=mem[i*64];
    uint64_t stride64=now()-a;
    munmap(p,size);
    if(sum!=n || s1!=496 || s64!=3072)return 3;
    printf("{\"pages\":%u,\"page_bytes\":%ld,\"mapped_bytes\":%zu,\"allocation_ns\":%" PRIu64 ",\"first_write_ns\":%" PRIu64 ",\"repeat_read_ns\":%" PRIu64 ",\"allocation_minor_faults\":%ld,\"first_minor_faults\":%ld,\"repeat_minor_faults\":%ld,\"useful_stride_reads\":32,\"stride1_ns\":%" PRIu64 ",\"stride64_ns\":%" PRIu64 ",\"page_checksum\":%u,\"stride1_checksum\":%u,\"stride64_checksum\":%u}\n",n,page,size,allocation,first,repeat,f1-f0,f2-f1,f3-f2,stride1,stride64,sum,s1,s64);
    return 0;
}
static int syscall_probe(unsigned n) {
    struct timespec t;
    uint64_t last=0,success1=0,success2=0,a=now();
    for(unsigned i=0;i<n;i++){if(clock_gettime(CLOCK_MONOTONIC,&t))return 2;uint64_t v=(uint64_t)t.tv_sec*1000000000+t.tv_nsec;if(v<last)return 3;last=v;success1++;}
    uint64_t library=now()-a;
    a=now();last=0;
    for(unsigned i=0;i<n;i++){if(syscall(SYS_clock_gettime,CLOCK_MONOTONIC,&t))return 2;uint64_t v=(uint64_t)t.tv_sec*1000000000+t.tv_nsec;if(v<last)return 3;last=v;success2++;}
    uint64_t kernel=now()-a;
    printf("{\"calls\":%u,\"library_success\":%" PRIu64 ",\"syscall_success\":%" PRIu64 ",\"library_ns\":%" PRIu64 ",\"explicit_syscall_ns\":%" PRIu64 "}\n",n,success1,success2,library,kernel);
    return 0;
}
typedef struct { unsigned n; int sleeping; uint64_t wall,cp; uint32_t sum; } task;
static void *thread_work(void *ptr){
    task *t=ptr; uint64_t a=now(), b=cpu(); uint32_t s=0;
    for(unsigned i=0;i<t->n;i++){
        for(unsigned j=0;j<4096;j++)s += (i+j)%17u;
        if(t->sleeping && i%16==0){struct timespec sleep={.tv_sec=0,.tv_nsec=100000L};while(nanosleep(&sleep,&sleep)&&errno==EINTR);}
    }
    t->sum=s;t->cp=cpu()-b;t->wall=now()-a;return NULL;
}
static int threads_probe(unsigned n) {
    task tasks[2]={{.n=n,.sleeping=0},{.n=n,.sleeping=1}};
    pthread_t thread[2];uint64_t a=now();
    if(pthread_create(&thread[0],NULL,thread_work,&tasks[0]))return 2;
    if(pthread_create(&thread[1],NULL,thread_work,&tasks[1]))return 2;
    if(pthread_join(thread[0],NULL)||pthread_join(thread[1],NULL))return 2;
    uint64_t elapsed=now()-a;
    if(tasks[0].sum!=tasks[1].sum)return 3;
    printf("{\"records_per_thread\":%u,\"checksum\":%u,\"process_wall_ns\":%" PRIu64 ",\"busy_wall_ns\":%" PRIu64 ",\"busy_cpu_ns\":%" PRIu64 ",\"sleeping_wall_ns\":%" PRIu64 ",\"sleeping_cpu_ns\":%" PRIu64 "}\n",n,tasks[0].sum,elapsed,tasks[0].wall,tasks[0].cp,tasks[1].wall,tasks[1].cp);
    return 0;
}
typedef struct { pthread_mutex_t *lock; unsigned *total; unsigned n; uint64_t waited, held; } lock_task;
static void *lock_work(void *ptr) {
    lock_task *t=ptr;
    for(unsigned i=0;i<t->n;i++){
        uint64_t a=now();
        pthread_mutex_lock(t->lock);
        uint64_t b=now();
        ++*t->total;
        /* Bound work under the protected lock; no sleep or unbounded holding. */
        volatile unsigned s=0;for(unsigned j=0;j<128;j++)s+=j;
        (void)s;
        uint64_t c=now();
        pthread_mutex_unlock(t->lock);
        t->waited+=b-a;t->held+=c-b;
    }
    return NULL;
}
static int lock_probe(unsigned n){
    pthread_mutex_t lock=PTHREAD_MUTEX_INITIALIZER;
    pthread_t th[2];unsigned total=0;
    lock_task task[2]={{.lock=&lock,.total=&total,.n=n},{.lock=&lock,.total=&total,.n=n}};
    for(int i=0;i<2;i++)if(pthread_create(&th[i],NULL,lock_work,&task[i]))return 2;
    for(int i=0;i<2;i++)if(pthread_join(th[i],NULL))return 2;
    pthread_mutex_destroy(&lock);
    if(total!=2*n)return 3;
    printf("{\"successful_increments\":%u,\"wait_a_ns\":%" PRIu64 ",\"hold_a_ns\":%" PRIu64 ",\"wait_b_ns\":%" PRIu64 ",\"hold_b_ns\":%" PRIu64 "}\n",total,task[0].waited,task[0].held,task[1].waited,task[1].held);
    return 0;
}
typedef struct { _Atomic unsigned *counter; unsigned iterations; } share_task;
static void *share_work(void *ptr) {
    share_task *t=ptr;
    for(unsigned i=0;i<t->iterations;i++)atomic_fetch_add_explicit(t->counter,1,memory_order_relaxed);
    return NULL;
}
static uint64_t share_run(_Atomic unsigned *a,_Atomic unsigned *b,unsigned iterations){
    share_task args[2]={{a,iterations},{b,iterations}};pthread_t th[2];uint64_t start=now();
    for(int i=0;i<2;i++)if(pthread_create(&th[i],NULL,share_work,&args[i]))exit(2);
    for(int i=0;i<2;i++)if(pthread_join(th[i],NULL))exit(2);
    if(atomic_load(a)!=iterations||atomic_load(b)!=iterations)exit(3);
    return now()-start;
}
static int sharing_probe(unsigned n){
    struct {alignas(64) _Atomic unsigned a; _Atomic unsigned b;} adjacent={0};
    struct {alignas(64) _Atomic unsigned a; alignas(64) _Atomic unsigned b;} padded={0};
    unsigned iterations=n*512;
    uint64_t a=share_run(&adjacent.a,&adjacent.b,iterations),b=share_run(&padded.a,&padded.b,iterations);
    printf("{\"increments_per_thread\":%u,\"adjacent_spacing_bytes\":%zu,\"padded_spacing_bytes\":%zu,\"adjacent_ns\":%" PRIu64 ",\"padded_ns\":%" PRIu64 "}\n",iterations,(size_t)((char*)&adjacent.b-(char*)&adjacent.a),(size_t)((char*)&padded.b-(char*)&padded.a),a,b);
    return 0;
}
typedef struct { unsigned offset,count; uint32_t sum; } scale_task;
static void *scale_work(void *ptr){
    scale_task *t=ptr;uint32_t s=0;
    for(unsigned i=0;i<t->count;i++)s+=(t->offset+i)%17;
    t->sum=s;return NULL;
}
static int scale_probe(unsigned workers){
    if(workers>8)return 2;
    const unsigned total=1048576;pthread_t th[8];scale_task t[8];
    uint64_t a=now();volatile uint32_t serial=checksum(total);uint64_t serial_ns=now()-a;
    a=now();unsigned offset=0;
    for(unsigned i=0;i<workers;i++){
        unsigned count=total/workers+(i<total%workers);
        t[i]=(scale_task){offset,count,0};offset+=count;
        if(pthread_create(&th[i],NULL,scale_work,&t[i]))return 2;
    }
    uint32_t sum=0;
    for(unsigned i=0;i<workers;i++){if(pthread_join(th[i],NULL))return 2;sum+=t[i].sum;}
    uint64_t parallel_ns=now()-a;
    if(sum!=serial)return 3;
    printf("{\"workers\":%u,\"elements\":%u,\"checksum\":%u,\"serial_ns\":%" PRIu64 ",\"parallel_ns\":%" PRIu64 "}\n",workers,total,sum,serial_ns,parallel_ns);
    return 0;
}
static int copy_probe(unsigned n){
    unsigned char src[1024],a[1024],b[1024],out[1024];
    uint32_t x=0,y=0;
    uint64_t st=now();
    for(unsigned i=0;i<n;i++){memset(src,(int)(i%251),sizeof src);memcpy(a,src,1024);memcpy(b,a,1024);memcpy(out,b,1024);for(size_t j=0;j<1024;j++)x+=out[j];}
    uint64_t triple=now()-st;st=now();
    for(unsigned i=0;i<n;i++){memset(src,(int)(i%251),sizeof src);memcpy(out,src,1024);for(size_t j=0;j<1024;j++)y+=out[j];}
    uint64_t single=now()-st;
    if(x!=y)return 3;
    printf("{\"records\":%u,\"payload_bytes\":%u,\"logical_triple_bytes\":%u,\"logical_single_bytes\":%u,\"checksum\":%u,\"triple_ns\":%" PRIu64 ",\"single_ns\":%" PRIu64 "}\n",n,n*1024,n*3072,n*1024,x,triple,single);
    return 0;
}
int main(int argc,char **argv) {
    if(argc!=3)return 2;
    char *end;errno=0;long n=strtol(argv[2],&end,10);
    if(errno||*end||n<1||n>256)return 2;
    if(!strcmp(argv[1],"checksum"))return checksum_probe((unsigned)n);
    if(!strcmp(argv[1],"clock"))return clock_probe((unsigned)n);
    if(!strcmp(argv[1],"cpu"))return cpu_probe((unsigned)n);
    if(!strcmp(argv[1],"memory"))return memory_probe((unsigned)n);
    if(!strcmp(argv[1],"syscall"))return syscall_probe((unsigned)n);
    if(!strcmp(argv[1],"threads"))return threads_probe((unsigned)n);
    if(!strcmp(argv[1],"lock"))return lock_probe((unsigned)n);
    if(!strcmp(argv[1],"sharing"))return sharing_probe((unsigned)n);
    if(!strcmp(argv[1],"scale"))return scale_probe((unsigned)n);
    if(!strcmp(argv[1],"copy"))return copy_probe((unsigned)n);
    return 2;
}
