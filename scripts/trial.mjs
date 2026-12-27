import {openUI} from './ui-kit.mjs';
import {createInterface} from 'node:readline/promises';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

// This facilitator tool only uses a separate exported web build with a temporary profile.
// No recording, clipboard permission or persistent participant identifiers.
const rehearsal=process.argv.includes('--rehearsal');
const prompt=rehearsal?null:createInterface({input:process.stdin,output:process.stdout});
const questions=[
 '找出线性代数的学习资料，收藏后在收藏列表找到它。',
 '核对本院推免推荐规则。指出发布单位、适用入学年级和接收端的区别。',
 '找到适用于凌水校区的美赛通知，把报名和缴费分别放进个人计划，在日历中核对。'
];
const rows=[];
const batch=rehearsal?'trial-rehearsal':new Date().toISOString().replace(/[:.]/g,'-');
if(!rehearsal){
 console.log('仅供主持人使用。先征得参与者同意。无需账号、真实个人信息或联网。');
 console.log('每项使用一份新数据，预设凌水、未来技术 / 人工智能学院、2024 级。');
 console.log('关闭应用或按 Ctrl+C 可以随时终止，未结束的整组不写入结果。');
}
try{
 for(let i=0;i<questions.length;i++){
  const ui=await openUI(batch+'/task-'+(i+1),{interactive:!rehearsal,width:390,height:780});
  const {ctx,page,click,id,tap,see,state,finish,output}=ui;
  let failure;
  try{
   await click('凌水');await click('学院与入学年级');await click('未来技术 / 人工智能学院');
   await page.getByLabel('入学年级（选填）').fill('2024');
   await click('开始使用');await see('第 17 周');
   await ctx.setOffline(true);
   await page.waitForTimeout(350);
   if(rehearsal){
    if(i===0){
     await id('search-input').fill('线代');await tap('link-course:linear');await tap('favorite');
     await click('返回');await tap('tab-Mine');await click('我的收藏');await id('link-course:linear').waitFor();
     assert.ok((await state()).favorites.includes('course:linear'));
    }else if(i===1){
     await id('search-input').fill('保研');await tap('link-source:recommend23');await see('年级不符');
     await tap('link-source:receive27');await see('招生年度');await see('接收端');
    }else{
     await id('search-input').fill('美赛');await tap('link-source:mcm27');await click('加入计划');
     await tap('add-mcm27-register');await tap('add-mcm27-pay');await click('查看计划');
     await id('task-mcm27-register').waitFor();await id('task-mcm27-pay').waitFor();assert.equal((await state()).tasks.length,2);
    }
    ui.note('自动演练完成 T'+(i+1)+'。不计入同学试用。');
   }else{
    console.log('\n任务 '+(i+1)+'　'+questions[i]);
    await prompt.question('读完题后由主持人按回车开始计时。');
    const start=performance.now();
    const result=await prompt.question('参与者停止操作时按回车。若中途退出，输入 q 后回车。');
    if(result.trim().toLowerCase()==='q')process.exitCode=2;
    else{
     const ms=Math.round(performance.now()-start);
     const independent=(await prompt.question('按验收标准独立完成？y 为是，其余为否。')).trim().toLowerCase()==='y';
     rows.push({task:'T'+(i+1),ms,independent,passed:independent&&ms<=90000});
     console.log('用时 '+(ms/1000).toFixed(1)+' 秒。');
    }
    if(rows.length===3){
     await writeFile(join(output,'../result.json'),JSON.stringify({mockDay:'2026-12-27',rows},null,2)+'\n');
     console.log('匿名记录位于 .work/trials/'+batch+'/result.json');
    }
   }
  }catch(e){failure=e}
  if(rehearsal) await finish(failure);
  else {
   // Keep user-entered content and screenshots out of the project evidence.
   await ui.close();
   if(failure)throw Error('试用中断，未保存个人页面。');
  }
  if(process.exitCode)break;
 }
} finally {prompt?.close();}
