#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <inttypes.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

// One producer, one FIFO worker, three requests; no unbounded workload.
enum { N = 3 };
typedef struct { uint64_t arrival, start, finish, ack; unsigned checksum; } request;
static request jobs[N];
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t ready = PTHREAD_COND_INITIALIZER;
static int available;
static unsigned service_ms = 2;
static uint64_t epoch;
static uint64_t now(void) {
    struct timespec t;
    if (clock_gettime(CLOCK_MONOTONIC, &t)) { perror("clock_gettime"); exit(1); }
    return (uint64_t)t.tv_sec * 1000000000 + (uint64_t)t.tv_nsec;
}
static void sleep_until(uint64_t deadline) {
    struct timespec t = { .tv_sec = deadline / 1000000000, .tv_nsec = deadline % 1000000000 };
    int rc;
    do { rc = clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &t, NULL); } while (rc == EINTR);
    if (rc) { fprintf(stderr, "clock_nanosleep: %d\n", rc); exit(1); }
}
// A fixed, observable record transformation plus a controlled internal wait.
// The wait is not CPU work: wall-clock service includes both.
static unsigned collect(unsigned id, uint64_t start) {
    unsigned checksum = id * 17u + 23u;
    sleep_until(start + (uint64_t)service_ms * 1000000);
    return checksum;
}
static void *worker(void *unused) {
    (void)unused;
    for (int i=0; i<N; ++i) {
        pthread_mutex_lock(&lock);
        while (available <= i) pthread_cond_wait(&ready, &lock);
        jobs[i].start = now();
        pthread_mutex_unlock(&lock);
        jobs[i].checksum = collect(i+1, jobs[i].start);
        jobs[i].finish = now();
        // Simulated in-process acknowledgement; not a durable or network ack.
        jobs[i].ack = now();
    }
    return NULL;
}
int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr,"usage: %s SERVICE_MS (1..100)\n",argv[0]); return 2; }
    char *end;
    errno=0;
    long value=strtol(argv[1],&end,10);
    if (errno || *end || value<1 || value>100) return 2;
    service_ms=(unsigned)value;
    pthread_t thread;
    if(pthread_create(&thread,NULL,worker,NULL)) return 1;
    epoch=now();
    for (int i=0; i<N; ++i) {
        sleep_until(epoch+(uint64_t)i*1000000);
        pthread_mutex_lock(&lock);
        jobs[i].arrival=now();
        available++;
        pthread_cond_signal(&ready);
        pthread_mutex_unlock(&lock);
    }
    if(pthread_join(thread,NULL)) return 1;
    for(int i=0; i<N; ++i) {
        if(jobs[i].checksum != (unsigned)(i+1)*17u+23u) return 3;
        printf("%d,%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%u\n",i+1,
            jobs[i].arrival-epoch,jobs[i].start-epoch,jobs[i].finish-epoch,jobs[i].ack-epoch,jobs[i].checksum);
    }
    return 0;
}
