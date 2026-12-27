const drawings=await Promise.all(['ink','valley','sky'].map(async name=>{
 const img=new Image()
 img.src='./v2/'+name+'.png'+version
 await img.decode()
 return img
}))
for(const [i,img] of drawings.entries()){
 gl.activeTexture(gl.TEXTURE5+i)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
 gl.generateMipmap(gl.TEXTURE_2D)
 gl.uniform1i(gl.getUniformLocation(program,['atlas','ridge','sky'][i]),5+i)
}
gl.activeTexture(gl.TEXTURE0)
