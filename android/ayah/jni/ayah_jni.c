// Speech-to-text for «اكتشف الآية»: runs the recitation model on the phone (whisper.cpp).
#include <jni.h>
#include <string.h>
#include <stdlib.h>
#include <android/log.h>
#include "whisper.h"

static struct whisper_context *ctx = NULL;

JNIEXPORT jboolean JNICALL Java_com_mushafi_app_AyahFinder_nativeLoad(JNIEnv *env, jclass cls, jstring path) {
    if (ctx) return JNI_TRUE;
    const char *p = (*env)->GetStringUTFChars(env, path, NULL);
    struct whisper_context_params cp = whisper_context_default_params();
    cp.use_gpu = false;
    ctx = whisper_init_from_file_with_params(p, cp);
    (*env)->ReleaseStringUTFChars(env, path, p);
    return ctx ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jbyteArray JNICALL Java_com_mushafi_app_AyahFinder_nativeHear(JNIEnv *env, jclass cls, jfloatArray pcm, jint threads) {
    if (!ctx) return (*env)->NewByteArray(env, 0);
    jsize n = (*env)->GetArrayLength(env, pcm);
    jfloat *data = (*env)->GetFloatArrayElements(env, pcm, NULL);
    struct whisper_full_params wp = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    wp.language = "ar";
    wp.translate = false;
    wp.no_timestamps = true;
    wp.single_segment = true;
    wp.print_progress = false;
    wp.print_realtime = false;
    wp.print_special = false;
    wp.print_timestamps = false;
    wp.n_threads = threads > 0 ? threads : 4;
    int rc = whisper_full(ctx, wp, data, n);
    (*env)->ReleaseFloatArrayElements(env, pcm, data, JNI_ABORT);
    if (rc != 0) return (*env)->NewByteArray(env, 0);
    size_t cap = 4096, len = 0; char *out = malloc(cap); out[0] = 0;
    int segs = whisper_full_n_segments(ctx);
    for (int i = 0; i < segs; i++) {
        const char *t = whisper_full_get_segment_text(ctx, i);
        size_t tl = strlen(t);
        if (len + tl + 2 > cap) { cap = (len + tl + 2) * 2; out = realloc(out, cap); }
        memcpy(out + len, t, tl); len += tl; out[len++] = ' '; out[len] = 0;
    }
    jbyteArray b = (*env)->NewByteArray(env, (jsize) len);
    (*env)->SetByteArrayRegion(env, b, 0, (jsize) len, (const jbyte *) out);
    free(out);
    return b;  // raw UTF-8; Java decodes it (tokens can split a letter)
}
