package in.winch.asterdemo;

import android.content.Context;
import java.io.*;
import java.nio.*;
import java.util.Locale;
import java.util.regex.Pattern;

/** Accepts PCM supplied by a participating call provider. Never opens a microphone. */
final class MobileSpeech implements AutoCloseable {
    private long handle;
    private static native long load(String path);
    private static native void release(long handle);
    private static native String decode(long handle,short[] pcm);
    static final int NO_INDICATOR=-1, UNCLEAR=-2, DISCUSSION=-3, REQUEST=-4, VERIFY=-5;
    private final Pattern protective, topic, request, verify, statement;
    private final Pattern[] rules;
    private final Pattern[] tamilRules,hindiRules,tanglishRules;
    private static final String[] REASONS={"credential_request","safe_account_transfer","remote_control_request","payment_threat","receive_money_trick"};
    MobileSpeech(Context ctx) throws IOException {
        try(InputStream in=ctx.getAssets().open("voice/payment-language.json")){
            org.json.JSONObject cfg=new org.json.JSONObject(new String(read(in,32768),java.nio.charset.StandardCharsets.UTF_8));
            protective=Pattern.compile(cfg.getString("protective"));topic=Pattern.compile(cfg.getString("topic"));
            request=Pattern.compile(cfg.getString("request"));verify=Pattern.compile(cfg.getString("verify"));
            statement=Pattern.compile(cfg.getString("statement"));
            rules=new Pattern[REASONS.length];tamilRules=new Pattern[REASONS.length];hindiRules=new Pattern[REASONS.length];tanglishRules=new Pattern[REASONS.length];
            for(int i=0;i<rules.length;i++){
                rules[i]=Pattern.compile(cfg.getJSONObject("rules").getString(REASONS[i]));
                tamilRules[i]=Pattern.compile(cfg.getJSONObject("native_rules").getJSONObject("ta").getString(REASONS[i]));
                hindiRules[i]=Pattern.compile(cfg.getJSONObject("native_rules").getJSONObject("hi").getString(REASONS[i]));
                tanglishRules[i]=Pattern.compile(cfg.getJSONObject("native_rules").getJSONObject("tanglish").getString(REASONS[i]));
            }
        }catch(org.json.JSONException ex){throw new IOException("Invalid speech rules",ex);}
        System.loadLibrary("winchvoice");
        File model=new File(ctx.getNoBackupFilesDir(),"whisper-tiny-be07e048.bin");
        if(!model.isFile()){
            File temp=File.createTempFile("weights",".tmp",ctx.getNoBackupFilesDir());
            try{
                try(InputStream in=ctx.getAssets().open("voice/model.bin");OutputStream out=new FileOutputStream(temp)){
                    byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);
                }
                if(!temp.renameTo(model) && !model.exists())throw new IOException("Model storage unavailable");
            }finally{temp.delete();}
        }
        handle=load(model.getAbsolutePath());if(handle==0)throw new IOException("Model unavailable");
    }
    static byte[] read(InputStream in,int maximum) throws IOException {
        ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;
        while((n=in.read(b))!=-1){if(out.size()+n>maximum)throw new IOException("Audio window too large");out.write(b,0,n);}
        return out.toByteArray();
    }
    static final class Analysis {
        final String language,transcript,english;final int reason;
        Analysis(String language,String transcript,String english,int reason){this.language=language;this.transcript=transcript;this.english=english;this.reason=reason;}
    }
    private int classify(String text,String original,String lang){
        String normal=text.toLowerCase(Locale.ROOT).replace('-',' ').replace('\u2019','\'');
        int result=topic.matcher(normal).find()?DISCUSSION:NO_INDICATOR;
        for(String part:normal.split("[.!?;]|\\bbut\\b")){
            if(protective.matcher(part).find())continue;
            for(int i=0;i<rules.length;i++)if(rules[i].matcher(part).find())return i;
            if(verify.matcher(part).find())result=VERIFY;
            else if(result!=VERIFY && request.matcher(part).find()){
                if(!statement.matcher(part).find())result=REQUEST;
                else if(result==NO_INDICATOR)result=DISCUSSION;
            }
        }
        if(!protective.matcher(normal).find()){
            Pattern[] nativePatterns="ta".equals(lang)?tamilRules:"hi".equals(lang)?hindiRules:null;
            if(nativePatterns!=null)for(int i=0;i<nativePatterns.length;i++)if(nativePatterns[i].matcher(original).find())return i;
            if("ta".equals(lang)||("en".equals(lang)&&Pattern.compile("\\b(?:unga|anuppu|anupunga|pannu|pannunga|sollu|sollunga|solli|kedaikka|panam|paisa)\\b",Pattern.CASE_INSENSITIVE).matcher(original).find()))
                for(int i=0;i<tanglishRules.length;i++)if(tanglishRules[i].matcher(original).find())return i;
        }
        return result;
    }
    Analysis analyze(byte[] audio,String language) throws IOException {
        if(audio.length<32000||audio.length>256000||audio.length%2!=0)throw new IOException("Invalid audio window");
        short[] pcm=new short[audio.length/2];
        ByteBuffer.wrap(audio).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(pcm);
        String decoded=decode(handle,pcm);if(decoded==null)throw new IOException("Speech model unavailable");
        String[] fields=decoded.split(String.valueOf('\u001f'),-1);
        if(fields.length!=3)throw new IOException("Speech result unavailable");
        if(fields[1].trim().isEmpty())return new Analysis(fields[0],"","",UNCLEAR);
        return new Analysis(fields[0],fields[1],fields[2],classify(fields[2],fields[1],fields[0]));
    }
    public void close(){if(handle!=0){release(handle);handle=0;}}
}
