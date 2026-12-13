package com.mushafi.app;

import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.Drawable;

/** One stationary app background across the safe content area and both transparent system bars:
 *  calm sand-gold light, warm black night, with a soft gold glow above and a quiet shade below. */
final class AppSurfaceDrawable extends Drawable {
 private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.DITHER_FLAG);
 private boolean dark;
 private int shaderWidth=-1,shaderHeight=-1;
 private Shader base,topGlow,bottomShade;
 AppSurfaceDrawable(Context context,boolean dark){this.dark=dark;}
 void setDark(boolean value){if(dark!=value){dark=value;shaderWidth=-1;invalidateSelf();}}
 @Override public void draw(Canvas canvas){
  Rect bounds=getBounds();int width=bounds.width(),height=bounds.height();if(width<=0||height<=0)return;
  int save=canvas.save();canvas.translate(bounds.left,bounds.top);canvas.clipRect(0,0,width,height);
  if(shaderWidth!=width||shaderHeight!=height){
   shaderWidth=width;shaderHeight=height;
   base=new LinearGradient(0,0,0,height,dark?new int[]{0xff1a150e,0xff0f0d0a,0xff080706}:new int[]{0xfff1e4c8,0xfff6f0e3,0xffeee3cf},new float[]{0,dark?.5f:.42f,1},Shader.TileMode.CLAMP);
   topGlow=ellipse(width*.85f,-height*.05f,width*.9f,height*.45f,dark?0x38d6b06a:0x73e8c478);
   bottomShade=ellipse(0,height*1.05f,width*.8f,height*.5f,dark?0x12d6b06a:0x291e180e);
  }
  paint.setStyle(Paint.Style.FILL);paint.setColor(Color.WHITE);
  paint.setShader(base);canvas.drawRect(0,0,width,height,paint);
  paint.setShader(topGlow);canvas.drawRect(0,0,width,height,paint);
  paint.setShader(bottomShade);canvas.drawRect(0,0,width,height,paint);paint.setShader(null);
  canvas.restoreToCount(save);
 }
 private static Shader ellipse(float x,float y,float rx,float ry,int color){
  RadialGradient gradient=new RadialGradient(0,0,1,new int[]{color,color&0x00ffffff},new float[]{0,.7f},Shader.TileMode.CLAMP);Matrix matrix=new Matrix();matrix.setScale(Math.max(1,rx),Math.max(1,ry));matrix.postTranslate(x,y);gradient.setLocalMatrix(matrix);return gradient;
 }
 @Override public void setAlpha(int alpha){/* The app surface is intentionally opaque. */}
 @Override public void setColorFilter(ColorFilter filter){paint.setColorFilter(filter);invalidateSelf();}
 @Override public int getOpacity(){return PixelFormat.OPAQUE;}
}
