// Local reviewer, never shipped in the Angular app. Only the emulator accepts this local token.
import { createInterface } from 'node:readline/promises';
const root = 'http://127.0.0.1:8080/v1/projects/demo-cottoncart/databases/(default)/documents';
async function api(path, body) {
  const response = await fetch(root + path, {
    method: body ? 'POST' : 'GET', redirect: 'error',
    headers: { Authorization:'Bearer owner', 'Content-Type':'application/json' },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw Error(await response.text());
  return response.json();
}

export async function review(id, approve, version) {
  if (!/^[\w-]+$/.test(id)) throw Error('Invalid ID');
  const shop = await api('/shops/' + id);
  const f = shop.fields;
  const fields = { isActive: {booleanValue:true} };
  for (const key of ['hours','deliveryKm','locality','name','city','state','pincode','tags','imageUrl','minPrice','maxPrice','rating','reviewCount','totalOrders']) {
    if (f[key]) fields[key] = f[key];
  }
  for (const key of ['lat','lng']) {
    const n = Number(f[key]?.doubleValue ?? f[key]?.integerValue ?? 0);
    fields[key] = {doubleValue: Math.round(n * 50) / 50};
  }
  const name = shop.name.replace('/shops/', '/listings/');
  await api(':commit',{writes:[
    {update:{name:shop.name,fields:{isActive:{booleanValue:approve},reviewState:{stringValue:approve?'approved':'rejected'}}},
     updateMask:{fieldPaths:['isActive','reviewState']},currentDocument:{updateTime:version || shop.updateTime}},
    approve ? {update:{name,fields}} : {delete:name}
  ]});
}

if (process.argv[1]?.endsWith('review-shop.mjs')) {
  const rl = createInterface({input:process.stdin,output:process.stdout});
  try {
    const shops = (await api('/shops?pageSize=500')).documents || [];
    shops.forEach(({fields:f},i)=>console.log(i+1, f.name.stringValue, f.city?.stringValue, f.isActive.booleanValue?'Published':'Private'));
    const selected = shops[Number(await rl.question('Shop number (blank exits): '))-1];
    if (selected) {
      const f = selected.fields;
      for(const key of ['name','ownerName','phone','address','locality','city','state','pincode','hours','deliveryKm','upi'])
        console.log(key, f[key]?.stringValue ?? f[key]?.integerValue ?? '-');
      const id = selected.name.split('/').pop();
      const payment = await fetch(root + '/paymentSettings/' + id, {redirect:'error',headers:{Authorization:'Bearer owner'}});
      if (payment.ok) {
        const info = await payment.json();
        console.log('Simulated payment ID',info.fields.upi.stringValue);
        if (await rl.question('Mark test ID reviewed? (yes/no) ') === 'yes') {
          await api(':commit',{writes:[{update:{name:info.name,fields:{reviewed:{booleanValue:true}}},
            updateMask:{fieldPaths:['reviewed']},currentDocument:{updateTime:info.updateTime}}]});
        }
      }
      const decision = await rl.question('Type publish to approve or hide to withdraw: ');
      if (['publish','hide'].includes(decision)) {
        await review(selected.name.split('/').pop(),decision==='publish',selected.updateTime);
        console.log('Local listing updated.');
      }
    }
  } finally {rl.close();}
}
