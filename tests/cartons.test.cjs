const test = require("node:test");
const assert = require("node:assert/strict");
require("ts-node").register({transpileOnly:true,compilerOptions:{module:"CommonJS"}});
const {validMix,validCartons,cartonRows} = require("../src/lib/cartons.ts");
const mix = Array.from({length:10}, (_, index)=>30 + index % 5);
test("10 and 12 mixed-size pairs are valid, single pairs and uniform cartons are rejected",()=>{
  for (const sizes of [mix, [...mix,30,31]]) assert.equal(validMix(sizes),true);
  for (const sizes of [[30],mix.slice(1),[...mix,30],Array(10).fill(30)]) assert.equal(validMix(sizes),false);
});
test("composition is independent of pair order and stock counts whole cartons",()=>{
  const row = {pairSizes:mix,stock:2};
  assert.ok(validCartons([row]));
  assert.equal(validCartons([row,{...row,pairSizes:[...mix].reverse()}]),false);
  for (const stock of [-1,0.5]) assert.equal(validCartons([{...row,stock}]),false);
  assert.deepEqual(cartonRows([row])[0].pairSizes,mix);
  assert.equal(cartonRows([row])[0].stock,2);
});
