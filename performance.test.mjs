import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const require=createRequire(import.meta.url);
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,'utf8'),
  {compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText,file);
const {performanceReport,orderTotals,startOfPeriod}=require('./src/app/models/performance.ts');
delete require.extensions['.ts'];

const now=Date.parse('2026-12-23T00:04:00+05:30');
const record={shopId:'A',createdAt:new Date(now-60000)};
const sale={...record,status:'delivered',leadId:'a',quotePaise:10001,
  advancePaise:3000,balancePaise:7001,receivedAt:true,balanceReceivedAt:true};
const lead={...record,id:'a',source:'maps',actions:{call:true,whatsapp:true}};
const report=(data={},days=30,shop='A')=>performanceReport({orders:[],reviews:[],leads:[],visits:[],...data},days,shop,now);

test('all orders count beyond the five newest, including action items',()=>{
  const orders=[...Array(7).fill(sale),{...record,status:'reported'},{...record,status:'cancelled'}];
  assert.deepEqual(orderTotals(orders),{total:9,delivered:7,pending:1});
  const r=report({orders});
  assert.equal(r.active,1);
  assert.equal(r.cancelled,1);
  assert.equal(r.deliveryRate,'77.8%');
});
test('Bengaluru calendar boundary accepts Date and Firestore timestamp',()=>{
  const cutoff=Date.parse('2026-12-17T00:00:00+05:30');
  assert.equal(startOfPeriod(7,now),cutoff);
  const orders=[cutoff-1,cutoff,now,now+1].map(t=>({...sale,createdAt:{toMillis:()=>t}}));
  assert.equal(report({orders},7).total,2);
  assert.equal(report({orders},0).total,3);
});
test('repeat orders count one converted lead and offline reports stay separate',()=>{
  const r=report({orders:[sale,sale],leads:[lead,{...lead,id:'b',source:'flyer',actions:{},outcome:'Purchased offline'}],
    visits:[{...record,kind:'shop',source:'maps'},{...record,kind:'product',source:'flyer'}]});
  assert.deepEqual([r.leads,r.buyers,r.offline,r.conversion,r.followUp],[2,1,1,'50%',0]);
  assert.deepEqual([r.shopViews,r.productViews,r.calls,r.whatsapp],[1,1,1,1]);
  assert.deepEqual(r.sources[0],{source:'maps',leads:1,views:1,buyers:1,offline:0});
  assert.equal(r.sources[1].offline,1);
});
test('no cross-shop attribution and hidden reviews excluded',()=>{
  const data={orders:[{...sale,shopId:'B'}],leads:[lead],reviews:[{...record,visible:false,overall:1},
    {...record,visible:true,overall:5},{...record,shopId:'B',visible:true,overall:3}]};
  assert.deepEqual([report(data).total,report(data).rating,report(data).reviews],[0,'5.0',1]);
  const market=report(data,30,'');
  assert.deepEqual([market.buyers,market.rating,market.total],[0,'4.0',1]);
});
test('cash totals use paise and confirmed receipts only, excluding standard deliveries',()=>{
  const advance={...sale,status:'balance_reported',balanceReceivedAt:null};
  const r=report({orders:[sale,advance,{...advance,status:'reported',receivedAt:null},
    {...advance,status:'refunded',refundPaise:3000},{...advance,status:'refund_sent',refundPaise:3000},
    {...record,status:'delivered'}]});
  assert.deepEqual([r.advances,r.balances,r.refunds,r.net,r.sales],[12000,7001,3000,16001,10001]);
});
test('quote revisions count once and empty ratios have no misleading percentage',()=>{
  const orders=[{...record,status:'quoted',quotePaise:100,history:[{status:'quoted'},{status:'revision'}]},
    {...record,status:'cancelled',quotePaise:200,history:[{status:'accepted'}]},
    {...record,status:'requested'}];
  const r=report({orders});
  assert.deepEqual([r.quoted,r.accepted,r.acceptance],[2,1,'50%']);
  assert.deepEqual([report().acceptance,report().conversion,report().rating,report().deliveryRate],['—','—','—','—']);
});

