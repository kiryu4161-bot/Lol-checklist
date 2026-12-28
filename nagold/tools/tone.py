import numpy as np,cv2
LO=np.array([.215,.155,.125],np.float32); HI=np.array([.80,.80,.80],np.float32) # B,G,R: Dunst abziehen
def grade(f):
    f=np.clip((f-LO)/(HI-LO),0,1); f=f**1.06; m=f.mean(-1,keepdims=True); return np.clip(m+(f-m)*1.28,0,1)
def tone(a):
    f=a.astype(np.float32)/255; bl=cv2.GaussianBlur(f,(0,0),1.5); f=grade(f+(f-bl)*.6); l=f.mean(2,keepdims=True); f=f+np.clip(.2-l,0,1)*.35*np.array([.85,1,.9],np.float32); return (np.clip(f*.93,0,1)*255).astype(np.uint8)
