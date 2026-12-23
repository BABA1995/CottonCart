// Run from the project root with @resvg/resvg-js 2.6.2 after creating the Android platform.
const fs=require('fs'), {Resvg}=require('@resvg/resvg-js');
const path='android/app/src/main/res/';
const art=fs.readFileSync('src/assets/icon/bababedding.svg','utf8').replace(/^[\s\S]*?<g /,'<g ').split('</svg>')[0];
function render(file,w,h,size,kind='flat'){
 const bg=kind==='alpha'?'':kind==='circle'?'<circle fill="#fff9e9" cx="'+w/2+'" cy="'+h/2+'" r="'+w/2+'"/>':'<rect width="100%" height="100%" fill="#fff9e9" rx="'+(kind==='round'?w*.19:0)+'"/>';
 const xml='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+bg+'<g transform="translate('+((w-size)/2)+' '+((h-size)/2)+') scale('+(size/500)+')">'+art+'</g></svg>';
 fs.writeFileSync(file,new Resvg(xml).render().asPng());
}
for(const [dpi,factor] of Object.entries({mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4})){
 const base=path+'mipmap-'+dpi+'/ic_launcher';
 for(const [suffix,dp,scale,shape] of [['',48,.86,'round'],['_round',48,.81,'circle'],['_foreground',108,.54,'alpha']]){
 const w=dp*factor;render(base+suffix+'.png',w,w,w*scale,shape);
 }
}
for(const dir of fs.readdirSync(path).filter(d=>d.startsWith('drawable'))){
 const p=path+dir+'/splash.png';if(!fs.existsSync(p))continue;
 const buf=fs.readFileSync(p), w=buf.readUInt32BE(16),h=buf.readUInt32BE(20);
 render(p,w,h,Math.min(w,h)*.36);
}
render('src/assets/icon/favicon.png',512,512,340);
render('src/assets/icon/apple-touch.png',180,180,145);

