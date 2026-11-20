"""Evaluate the live six-second windows on an authorised labelled audio manifest.

CSV columns: path,language,label (0 or 1),expected_reasons (optional pipe-separated
reason IDs),reference_transcript (optional). Each row is an entire consented test
track. Paths are relative to the manifest. Outputs contain aggregate metrics only.
"""
import argparse
import csv
import json
import math
from pathlib import Path
import time
import unicodedata

import av
from faster_whisper import WhisperModel
from voice import evaluate

def windows(path):
    resampler=av.AudioResampler(format='s16',layout='mono',rate=16000)
    pending=bytearray()
    with av.open(str(path)) as media:
        for frame in media.decode(audio=0):
            for mono in resampler.resample(frame):
                pending.extend(mono.to_ndarray().astype('<i2',copy=False).tobytes())
                while len(pending)>=192000:
                    yield bytes(pending[:192000])
                    del pending[:160000]
        for mono in resampler.resample(None):
            pending.extend(mono.to_ndarray().astype('<i2',copy=False).tobytes())
    if len(pending)>=32000:yield bytes(pending[:192000])

def metric(n,total):
    if total==0:return None
    p=n/total;z=1.96;den=1+z*z/total
    centre=(p+z*z/(2*total))/den
    spread=z*math.sqrt(p*(1-p)/total+z*z/(4*total*total))/den
    return {"estimate":round(p,4),"wilson95":[round(max(0,centre-spread),4),round(min(1,centre+spread),4)]}

def edit_distance(a,b):
    previous=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        current=[i]
        for j,y in enumerate(b,1):current.append(min(current[-1]+1,previous[j]+1,previous[j-1]+(x!=y)))
        previous=current
    return previous[-1]

def normalise_text(text):
    text=unicodedata.normalize('NFC',text).casefold()
    return ''.join(ch for ch in text if not ch.isspace() and not unicodedata.category(ch).startswith('P'))

def stitch(existing,new):
    left=existing.split();right=new.split()
    for size in range(min(16,len(left),len(right)),0,-1):
        if [x.casefold() for x in left[-size:]]==[x.casefold() for x in right[:size]]:return ' '.join(left+right[size:])
    return ' '.join(left+right)

def evaluate_manifest(manifest):
    model=WhisperModel('base',device='cpu',compute_type='int8',local_files_only=True,cpu_threads=4)
    groups={}
    with manifest.open(encoding='utf-8-sig',newline='') as stream:
        for row in csv.DictReader(stream):
            lang=row['language'];label=row['label']
            if lang not in {'auto','en','hi','ta','tanglish'} or label not in {'0','1'}:raise ValueError('Invalid language or label')
            state='abstain';started=time.monotonic();predicted_reasons=set();transcript=''
            for pcm in windows(manifest.parent/row['path']):
                result=evaluate(model,pcm,lang)
                predicted_reasons.update(result.get('reasons',[]))
                if result.get('transcript'):transcript=stitch(transcript,result['transcript'])
                if result['state']=='warning':state='warn';break
                if result['state'] in ('no_indicator','payment_request','payment_discussion','verify_recipient'):state='no_indicator'
            expected_reasons=set(filter(None,row.get('expected_reasons','').split('|')))
            for key in ['overall',lang]:
                counts=groups.setdefault(key,dict(tp=0,fp=0,tn=0,fn=0,abstained=0,tracks=0,seconds=0,intents={},cer_edits=0,cer_chars=0,cer_tracks=0))
                counts['tracks']+=1
                counts['seconds']+=time.monotonic()-started
                if state=='abstain':counts['abstained']+=1
                if label=='1':counts['tp' if state=='warn' else 'fn']+=1
                elif state=='warn':counts['fp']+=1
                elif state!='abstain':counts['tn']+=1
                for reason in expected_reasons|predicted_reasons:
                    intent=counts['intents'].setdefault(reason,dict(tp=0,fp=0,fn=0))
                    if reason in expected_reasons and reason in predicted_reasons:intent['tp']+=1
                    elif reason in predicted_reasons:intent['fp']+=1
                    else:intent['fn']+=1
                reference=row.get('reference_transcript','').strip()
                if reference:
                    ref=normalise_text(reference);hyp=normalise_text(transcript)
                    counts['cer_edits']+=edit_distance(ref,hyp);counts['cer_chars']+=len(ref);counts['cer_tracks']+=1
    for c in groups.values():
        c['precision']=metric(c['tp'],c['tp']+c['fp'])
        c['recall']=metric(c['tp'],c['tp']+c['fn'])
        c['coverage']=metric(c['tracks']-c['abstained'],c['tracks'])
        c['seconds']=round(c['seconds'],2)
        c['character_error_rate']=round(c['cer_edits']/c['cer_chars'],4) if c['cer_chars'] else None
        c['reference_transcript_tracks']=c.pop('cer_tracks')
        c.pop('cer_edits');c.pop('cer_chars')
        for intent in c['intents'].values():
            intent['precision']=metric(intent['tp'],intent['tp']+intent['fp'])
            intent['recall']=metric(intent['tp'],intent['tp']+intent['fn'])
    return groups

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('manifest',type=Path)
    print(json.dumps(evaluate_manifest(parser.parse_args().manifest),indent=2))
