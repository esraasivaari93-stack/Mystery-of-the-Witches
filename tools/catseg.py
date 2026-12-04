import sys, json, numpy as np, onnxruntime as ort
from PIL import Image
model, out = sys.argv[1], sys.argv[2]
boxes = json.load(open('tools/cat_boxes.json'))
sess = ort.InferenceSession(model, providers=['CPUExecutionProvider'])
iname = sess.get_inputs()[0].name
mean=np.array([0.485,0.456,0.406]); std=np.array([0.229,0.224,0.225])
for k,(u0,v0,u1,v1) in boxes.items():
    p,s = k.split('_')
    fig = Image.open(f'public/assets/profiles/{p}/figure{s}.webp').convert('RGBA')
    W,H = fig.size
    x0=max(0,int((u0-0.06)*W)); y0=max(0,int((v0-0.05)*H)); x1=min(W,int((u1+0.06)*W)); y1=H
    crop = fig.crop((x0,y0,x1,y1))
    rgb = Image.new('RGB', crop.size, (40,40,40)); rgb.paste(crop, (0,0), crop)
    x = np.asarray(rgb.resize((1024,1024), Image.LANCZOS), np.float32)/255.0
    x = ((x-mean)/std).transpose(2,0,1)[None].astype(np.float32)
    pr = 1/(1+np.exp(-sess.run(None,{iname:x})[0][0,0]))
    m = Image.fromarray((pr*255).astype(np.uint8)).resize(crop.size, Image.LANCZOS)
    full = Image.new('L',(W,H),0); full.paste(m,(x0,y0))
    full.save(f'{out}/cat_{k}.png'); print(k)
