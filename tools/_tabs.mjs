import { createRequire } from 'node:module';
const require = createRequire('/home/user/Website/package.json');
const { chromium } = require('playwright');
const [w,h,dark,staff,lang,suffix] = [Number(process.argv[2]),Number(process.argv[3]),process.argv[4]==='1',process.argv[5]==='1',process.argv[6],process.argv[7]];
const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: dark?'dark':'light' });
if (staff) await c.addCookies([{ name:'t12a_session', value:'mock', domain:'127.0.0.1', path:'/' }]);
if (lang) await c.addCookies([{ name:'s12a_lang', value:lang, domain:'127.0.0.1', path:'/' }]);
const p = await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&!/status of (401|403|404)/.test(m.text())&&errs.push(m.text()));
const id = process.argv[8]||'8629aa50';
for (const tab of (process.argv[9]||'overview,sheet,sources,post,discussion,history,instruction,info').split(',')) {
  await p.goto(`http://127.0.0.1:${process.env.P||4401}/fact-checks/${id}${tab==='overview'?'':'#'+tab}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `/home/user/Website/tools/captures/tab-${tab}-${w}${dark?'-sombre':''}${staff?'-staff':''}${lang?'-'+lang:''}${suffix||''}.png` });
}
console.log(errs.join('\n')||'no errors'); await b.close();
