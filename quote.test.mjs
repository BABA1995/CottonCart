import assert from 'node:assert/strict';
import { doc, getDoc, writeBatch, updateDoc, serverTimestamp } from 'firebase/firestore';

export async function checkQuotes(c,shop,other,shopName='Demo',v6=false){
  const denied = p=>assert.rejects(p,{code:'permission-denied'});
  const leadId=c.uid+'_'+shop.uid;
  const ref=(u,id)=>doc(u.db,'orders',id);
  const now=serverTimestamp;
  const request=(id,extra={})=>{
    const b=writeBatch(c.db);
    b.set(doc(c.db,'leads',leadId),{actions:{order:now()},lastAt:now()},{merge:true});
    b.set(ref(c,id),{customerId:c.uid,shopId:shop.uid,shopName,leadId,quantity:2,
      mattressType:'custom',size:'Double',deliveryPhone:'0000000000',deliveryAddress:'Test',
      status:'requested',createdAt:now(),updatedAt:now(),...extra});
    return b.commit();
  };
  const step=async(u,id,status,data={})=>{
    const fields={status,updatedAt:now()};
    if(v6){
      const old=(await getDoc(ref(c,id))).data();
      const detail={quoted:old.terms,revision:old.changeNote,reported:old.paymentRef,balance_reported:old.balanceRef,
        refund_requested:old.cancelReason,refund_sent:old.refundRef,refund_issue:old.refundIssue}[old.status] || '';
      fields.history=[...(old.history||[]),{at:old.updatedAt,status:old.status,price:old.quotePaise||0,
        days:old.deliveryDays||0,minutes:old.validMinutes||10080,detail}];
    }
    return updateDoc(ref(u,id),{...fields,...data});
  };
  const quote={...(v6?{validMinutes:10080}:{}),quotePaise:999905,deliveryDays:7,terms:'Includes delivery',quotedAt:now()};
  const payment={advancePaise:299972,paymentRef:'TEST-42',reportedAt:now()};
  const id=c.uid+'-quote';
  await denied(request(id,{status:'pending'}));
  await denied(request(id,{quotePaise:1}));
  await denied(request(id,{mattressType:'foam',size:'Custom',customLength:70,customWidth:50,customThickness:5,status:'pending'}));
  await request(id);
  await denied(step(shop,id,'confirmed'));
  await denied(step(c,id,'quoted',quote));
  await denied(step(shop,id,'quoted',{...quote,quotePaise:0}));
  await denied(step(shop,id,'quoted',{...quote,deliveryDays:0}));
  await step(shop,id,'quoted',quote);
  await denied(step(other,id,'accepted',{acceptedAt:now()}));
  await denied(step(c,id,'accepted',{acceptedAt:now(),quotePaise:100}));
  await denied(step(shop,id,'confirmed',{receivedAt:now()}));
  await step(c,id,'accepted',{acceptedAt:now()});
  await denied(step(shop,id,'in_progress'));
  await denied(step(c,id,'reported',{...payment,advancePaise:299971}));
  await denied(step(c,id,'reported',{...payment,advancePaise:299973}));
  await denied(step(c,id,'reported',{...payment,paymentRef:''}));
  await step(c,id,'reported',payment);
  await denied(step(c,id,'confirmed',{receivedAt:now()}));
  await denied(step(shop,id,'in_progress'));
  await step(shop,id,'accepted');
  await denied(step(c,id,'reported',payment));
  await step(c,id,'reported',{...payment,paymentRef:'TEST-43'});
  await step(shop,id,'confirmed',{receivedAt:now()});
  await denied(step(shop,id,'cancelled'));
  await denied(step(shop,id,'in_progress',{terms:'changed'}));
  const balance={balanceRef:'BAL-50',balancePaise:699933,balanceReportedAt:now()};
  const receipt={balanceReceivedAt:now()};
  await step(shop,id,'in_progress');
  if(v6) await denied(step(c,id,'refund_requested',{cancelReason:'Too late'}));
  await denied(step(c,id,'balance_reported',balance));
  await step(shop,id,'ready');
  await denied(step(shop,id,'delivered'));
  await denied(step(shop,id,'paid',receipt));
  await denied(step(shop,id,'balance_reported',balance));
  await denied(step(other,id,'balance_reported',balance));
  await denied(step(c,id,'balance_reported',{...balance,balanceRef:'test-43'}));
  await denied(step(c,id,'balance_reported',{...balance,balancePaise:699934}));
  await denied(step(c,id,'balance_reported',{...balance,balancePaise:699932}));
  await denied(step(c,id,'balance_reported',{...balance,advancePaise:1}));
  await denied(step(c,id,'balance_reported',{...balance,balanceRef:'xx'}));
  await step(c,id,'balance_reported',balance);
  await denied(step(shop,id,'delivered'));
  await denied(step(c,id,'paid',receipt));
  await denied(step(other,id,'paid',receipt));
  await step(shop,id,'ready');
  await denied(step(c,id,'balance_reported',balance));
  await step(c,id,'balance_reported',{...balance,balanceRef:'BAL-51'});
  await denied(step(shop,id,'paid',{...receipt,balancePaise:1}));
  await denied(step(shop,id,'paid'));
  await step(shop,id,'paid',receipt);
  await denied(step(c,id,'delivered'));
  await denied(step(shop,id,'delivered',{balanceRef:'CHANGED'}));
  await step(shop,id,'delivered');
  await denied(step(shop,id,'ready'));
  const done=(await getDoc(ref(c,id))).data();
  assert.equal(done.advancePaise+done.balancePaise,done.quotePaise);
  assert.equal(done.balanceRef,'BAL-51');
  assert.ok(done.balanceReceivedAt);
  assert.equal((await getDoc(ref(c,id))).data().advancePaise,299972);
  await request(id+'d');await step(shop,id+'d','quoted',quote);await step(c,id+'d','declined');
  await denied(step(shop,id+'d','confirmed'));
  if (v6) {
    // Set an already expired issuance time in the local emulator only.
    const expired=id+'expired';
    await request(expired);
    await step(shop,expired,'quoted',{...quote,validMinutes:1});
    const url='http://127.0.0.1:8080/v1/projects/demo-cottoncart/databases/(default)/documents/orders/'+expired;
    const seeded=await fetch(url+'?updateMask.fieldPaths=quotedAt',{
      method:'PATCH',redirect:'error',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
      body:JSON.stringify({fields:{quotedAt:{timestampValue:'2020-01-01T00:00:00Z'}}})
    });
    assert.ok(seeded.ok);
    await denied(step(c,expired,'accepted',{acceptedAt:now()}));
    await step(c,expired,'revision',{changeNote:'Renew quote'});
    await step(c,expired,'cancelled');
    const rev=id+'r';
    await request(rev);
    await denied(step(shop,rev,'quoted',{...quote,validMinutes:0}));
    await step(shop,rev,'quoted',quote);
    await denied(step(c,rev,'revision',{changeNote:'   '}));
    await denied(step(c,rev,'revision',{changeNote:'Change',history:[]}));
    await step(c,rev,'revision',{changeNote:'Please revise delivery'});
    await denied(step(c,rev,'accepted',{acceptedAt:now()}));
    await step(shop,rev,'quoted',{...quote,deliveryDays:4});
    await step(c,rev,'accepted',{acceptedAt:now()});
    await step(c,rev,'cancelled');
    const rid=id+'refund';
    await request(rid);
    await step(shop,rid,'quoted',quote);
    await step(c,rid,'accepted',{acceptedAt:now()});
    await step(c,rid,'reported',payment);
    await step(shop,rid,'confirmed',{receivedAt:now()});
    await denied(step(c,rid,'cancelled'));
    await step(c,rid,'refund_requested',{cancelReason:'Moved'});
    await denied(step(shop,rid,'in_progress'));
    const refund={refundRef:'R-900',refundPaise:payment.advancePaise};
    await denied(step(shop,rid,'refund_sent',{...refund,refundPaise:1}));
    await denied(step(shop,rid,'refund_sent',{...refund,refundRef:payment.paymentRef}));
    await step(shop,rid,'refund_sent',refund);
    await denied(step(shop,rid,'refunded'));
    await step(c,rid,'refund_issue',{refundIssue:'Wrong reference'});
    await denied(step(shop,rid,'refund_sent',refund));
    await step(shop,rid,'refund_sent',{...refund,refundRef:'R-901'});
    await step(c,rid,'refunded');
    await denied(step(shop,rid,'in_progress'));
    const saved=(await getDoc(ref(c,rid))).data();
    assert.equal(saved.history.length,9);
    assert.equal(saved.history[6].detail,'R-900');
  }
  await request(id+'w');await step(c,id+'w','cancelled');
}

