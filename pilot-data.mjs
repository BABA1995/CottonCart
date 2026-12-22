// Fictional Bengaluru records for the local demo only. Approximate area centres.
export const shops=[
 ['Fern Cotton','Nila','Jayanagar','560011',12.929,77.583,'#216855','#91be97'],
 ['Indigo Sleep','Ravi','Whitefield','560066',12.970,77.750,'#364e87','#95bad8'],
 ['Terra Loom','Maya','Rajajinagar','560010',12.990,77.553,'#954435','#e6a570'],
 ['Lotus Bedding','Kabir','Indiranagar','560038',12.978,77.640,'#783e68','#db9fb3']
];
export const products=[
 ['mattress','Pure cotton mattress','Queen',8500,14],
 ['mattress','Pocket spring mattress','King',14500,18],
 ['mattress','Memory foam mattress','Queen',11900,10],
 ['mattress','Coir support mattress','Single',6200,8],
 ['pillow','Cloud pillow','18 × 27 in',550,1],
 ['pillow_cover','Pillow cover pair','18 × 27 in',350,0],
 ['bed_sheet','Cotton sheet set','Queen',1250,0],
 ['bed_cover','Woven bed cover','King',2300,2],
 ['quilt','Lightweight razai','Double',2850,3],
 ['mattress_protector','Fitted protector','Queen',1550,0],
 ['ready_bed','Wooden platform bed','Queen',18500,0],
 ['other','Round bolster','24 in',750,1]
];
export const price=(i,p)=>p+(i*(p>=5000?500:50));
export const phone=i=>'00000130'+String(i+1).padStart(2,'0');

