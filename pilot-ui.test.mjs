import { parseTemplate } from '@angular/compiler';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const read = path => readFileSync('src/app/'+path, 'utf8');
const source = ts.transpile(read('feature-visibility.ts'),{module:ts.ModuleKind.ESNext});
const {featureVisibility: flags} = await import('data:text/javascript,'+encodeURIComponent(source));
function template(page) {
  const path = 'pages/'+page+'/'+page.split('/').at(-1)+'.page.html';
  const text = read(path);
  const tree = parseTemplate(text,path);
  assert.equal(tree.errors,null);
  const guards = [];
  function walk(nodes) {
    for(const node of nodes || []) {
      const expr = node.expression?.source;
      if(expr?.startsWith('features.')) guards.push([expr.split(' ')[0].slice(9),node.sourceSpan]);
      walk(node.branches);
      walk(node.children);
    }
  }
  walk(tree.nodes);
  function check(marker,feature) {
    const idx = text.indexOf(marker);
    assert.ok(idx>=0,marker);
    const hits = guards.filter(([,span])=>span.start.offset<=idx && idx<span.end.offset).map(([name])=>name);
    assert.deepEqual(hits,feature?[feature]:[],marker);
    if(feature) assert.equal(flags[feature],false);
  }
  return {text,check};
}
test('Guest browsing comes before the two separate sign-in choices',()=>{
  const {text}=template('role-select');
  assert.match(text,/navigateForward\('\/customer'\)[\s\S]*selectRole\('customer'\)[\s\S]*selectRole\('shop'\)/);
});
test('Customer discovery and order actions remain available',()=>{
  const {check,text}=template('customer/home');
  for(const marker of ['<bb-nav', 'goToEnquiries()', 'browseArea(', 'toggleSaved(', 'View Shop','shopSignIn()']) check(marker);
  check('<app-invite-entry','customerReferrals');
  check('title="Compare','compareShops');
  check('class="compare-panel"','compareShops');
  check('Recently viewed','viewingHistory');
  check('value="map"','shopMap');
  assert.match(text,/<details class="shop-filters">[\s\S]*Saved products[\s\S]*resetFilters[\s\S]*<\/details>/);
  template('customer/shop-detail').check('<app-marketing','customerReferrals');
});
test('Owner actions stay outside analytics and promotion controls',()=>{
  const {check}=template('shop/dashboard');
  check('class="stats-row"','shopPerformance');
  check('<app-performance','shopPerformance');
  check('<app-marketing','shopPromotion');
  for(const action of ['goToOrders()', 'goToCatalog()', 'goToProfile()', 'goToLeads()']) check(action);
});
test('One add product control and optional fabric measurements',()=>{
  assert.equal(template('shop/catalog').text.match(/goAddItem\(\)/g).length,1);
  assert.match(template('shop/item-form').text,/<details class="fabric-options">[\s\S]*GSM[\s\S]*Thread Count[\s\S]*Metres[\s\S]*<\/details>[\s\S]*Quantity in stock/);
});
