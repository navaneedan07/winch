#include <jni.h>
#include <whisper.h>
#include <vector>
#include <string>
#include <cmath>

extern "C" JNIEXPORT jlong JNICALL
Java_in_winch_asterdemo_MobileSpeech_load(JNIEnv *env,jclass,jstring path){
    auto name=env->GetStringUTFChars(path,nullptr);
    auto params=whisper_context_default_params();
    params.use_gpu=false;
    auto *ctx=whisper_init_from_file_with_params(name,params);
    env->ReleaseStringUTFChars(path,name);
    return reinterpret_cast<jlong>(ctx);
}
extern "C" JNIEXPORT void JNICALL
Java_in_winch_asterdemo_MobileSpeech_release(JNIEnv *,jclass,jlong handle){
    whisper_free(reinterpret_cast<whisper_context *>(handle));
}
extern "C" JNIEXPORT jstring JNICALL
Java_in_winch_asterdemo_MobileSpeech_decode(JNIEnv *env,jclass,jlong handle,jshortArray pcm){
    const int n=env->GetArrayLength(pcm);
    auto *ctx=reinterpret_cast<whisper_context *>(handle);
    if(!ctx || n<16000 || n>128000)return nullptr;
    std::vector<jshort> input(n);
    env->GetShortArrayRegion(pcm,0,n,input.data());
    std::vector<float> samples(n);
    float energy=0;
    for(int i=0;i<n;i++){samples[i]=input[i]/32768.f;energy+=samples[i]*samples[i];}
    if(energy/n<0.000009f)return env->NewStringUTF("unknown\x1f\x1f");
    auto params=whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    params.language="auto";
    // "auto" selects the language; detect_language alone exits before decoding words.
    params.detect_language=false;
    params.translate=false;
    params.n_threads=4;
    params.no_context=true;
    params.single_segment=true;
    params.suppress_blank=true;
    params.print_progress=false;params.print_realtime=false;params.print_timestamps=false;
    params.temperature_inc=0.f;
    const int error=whisper_full(ctx,params,samples.data(),n);
    if(error)return nullptr;
    const char *detected=whisper_lang_str(whisper_full_lang_id(ctx));
    std::string language=detected?detected:"unknown",transcript;
    for(int i=0;i<whisper_full_n_segments(ctx);i++)
        if(whisper_full_get_segment_no_speech_prob(ctx,i)<0.60f)transcript+=whisper_full_get_segment_text(ctx,i);
    std::string english=transcript;
    if(!transcript.empty() && language!="en"){
        params.language=language.c_str();
        params.detect_language=false;
        params.translate=true;
        if(whisper_full(ctx,params,samples.data(),n)!=0)return nullptr;
        english.clear();
        for(int i=0;i<whisper_full_n_segments(ctx);i++)
            if(whisper_full_get_segment_no_speech_prob(ctx,i)<0.60f)english+=whisper_full_get_segment_text(ctx,i);
    }
    std::string result=language;result.push_back('\x1f');result+=transcript;result.push_back('\x1f');result+=english;
    return env->NewStringUTF(result.c_str());
}
