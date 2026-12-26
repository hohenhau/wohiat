from PIL import Image
import numpy as np,base64,io,pathlib
out=pathlib.Path(__file__).resolve().parents[1]/'data/depth.js'
def mosaic(z,x0,x1,y0,y1):
 a=np.zeros(((y1-y0)*256,(x1-x0)*256),dtype='uint8')
 for x in range(x0,x1):
  for y in range(y0,y1):
   p=np.array(Image.open(f'tiles/{z}/{x}/{y}.png')).astype(float)
   i,j=(y-y0)*256,(x-x0)*256
   a[i:i+256,j:j+256]=np.clip(np.ceil(32768-p[:,:,0]*256-p[:,:,1]-p[:,:,2]/256),0,160)
 return a
def png(a):
 b=io.BytesIO();Image.fromarray(a).save(b,format='PNG');return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
a=mosaic(4,0,16,0,16)
lat=np.linspace(90,-90,2048,endpoint=False)-90/2048
y=(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)*2048
world=a[np.clip(y.astype(int),0,4095)];world[abs(lat)>85]=160
sea=mosaic(8,119,137,74,90)
out.write_text("const worldDepth='"+png(world)+"', northDepth='"+png(sea[::2,::2].copy())+"'\n")
