/* Original, optional Pico 2 comparison. No Linux/PMU timing is claimed. */
#include "pico/stdlib.h"
#include <inttypes.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
static const uint32_t flash_values[16]={11,19,23,3,41,5,7,13,17,29,31,37,43,47,53,59};
static uint32_t sram_values[16];
static atomic_uint_least32_t alarm_time;
static atomic_bool alarm_done;
static int64_t alarm_callback(alarm_id_t id,void *context){
    (void)id;(void)context;
    atomic_store_explicit(&alarm_time,time_us_32(),memory_order_relaxed);
    atomic_store_explicit(&alarm_done,true,memory_order_release);
    return 0;
}
static uint32_t traverse(volatile const uint32_t *data){
    uint32_t sum=0;
    for(unsigned repeat=0;repeat<1000;repeat++)
        for(unsigned i=0;i<16;i++)sum+=data[i];
    return sum;
}
int main(void){
    stdio_init_all();
    sleep_ms(2500);
    memcpy(sram_values,flash_values,sizeof flash_values);
    uint32_t wanted=0;
    for(unsigned i=0;i<16;i++)wanted+=flash_values[i]*1000;
#if defined(__riscv)
    const char *architecture="RISC-V";
#else
    const char *architecture="Arm";
#endif
    printf("{\"schema_version\":1,\"format\":\"pico2-firmware-v1\",\"kind\":\"local-firmware\","
           "\"run_id\":\"boot-%" PRIu64 "\",\"target\":{\"board\":\"Pico 2 (RP2350)\",\"architecture\":\"%s\"},"
           "\"source_revision\":\"sha256:%s\",\"sdk_version\":\"%s\",\"compiler\":\"%s\","
           "\"clock\":\"time_us_64; callback uses modulo 32-bit microsecond clock\",\"unit\":\"us\","
           "\"input\":{\"accesses\":16000,\"alarm_target_us\":5000},\"repetitions\":5,\"raw_samples\":[",
           time_us_64(),architecture,LAB_SOURCE_SHA,LAB_SDK_VERSION,LAB_COMPILER_VERSION);
    for(unsigned r=0;r<5;r++){
        uint64_t best=UINT64_MAX;
        for(unsigned i=0;i<100;i++){
            uint64_t a=time_us_64(),b=time_us_64();
            if(b>a&&b-a<best)best=b-a;
        }
        uint64_t a=time_us_64();uint32_t f=traverse(flash_values);uint64_t flash_us=time_us_64()-a;
        a=time_us_64();uint32_t s=traverse(sram_values);uint64_t sram_us=time_us_64()-a;
        atomic_store_explicit(&alarm_done,false,memory_order_relaxed);
        uint32_t begin=time_us_32();
        alarm_id_t alarm=add_alarm_in_us(5000,alarm_callback,NULL,true);
        uint64_t timeout=time_us_64()+100000;
        while(alarm>=0&&!atomic_load_explicit(&alarm_done,memory_order_acquire)&&time_us_64()<timeout)tight_loop_contents();
        bool done=alarm>=0&&atomic_load_explicit(&alarm_done,memory_order_acquire);
        uint32_t alarm_us=atomic_load_explicit(&alarm_time,memory_order_relaxed)-begin;
        if(alarm>=0&&!done)cancel_alarm(alarm);
        printf("%s{\"index\":%u,\"clock_min_positive_us\":",r?",":"",r+1);
        if(best==UINT64_MAX)printf("null");else printf("%" PRIu64,best);
        printf(",\"flash_candidate_us\":%" PRIu64 ",\"sram_candidate_us\":%" PRIu64 ",\"flash_checksum\":%" PRIu32 ",\"sram_checksum\":%" PRIu32 ",\"checksum_ok\":%s,\"alarm_elapsed_us\":",flash_us,sram_us,f,s,(f==wanted&&s==wanted)?"true":"false");
        if(done)printf("%" PRIu32,alarm_us);else printf("null");
        printf("}");
    }
    printf("],\"limitations\":[\"Unverified hardware until actual serial run. Verify linker-map memory placement and SDK revision.\",\"Flash XIP cache, compiler and timer/alarm overhead affect timings; callback delay is not full interrupt-entry latency.\"]}\n");
    while(true)sleep_ms(1000);
}
