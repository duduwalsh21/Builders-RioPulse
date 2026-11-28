import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const responses=JSON.parse(await fs.readFile('reports/teste-assistente.json','utf8'));
const investigation=JSON.parse(await fs.readFile('reports/teste-investigador.json','utf8'));
const dir='.impeccable/review/agentes';await fs.mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'/tmp/rio-pulse-browsers/chromium-1255/chrome-linux64/chrome',args:['--no-sandbox']});
const errors=[];
try {
 for(const width of [1440,390,320]) {
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/assistente',r=>r.fulfill({json:responses[0]}));
  await page.route('**/api/investigacoes/proximo',r=>r.fulfill({json:{pendente:false,investigacao:{evento_id:investigation.evento,status:investigation.status,passos:investigation.passos,dossie:investigation.dossie,erro:investigation.erro}}}));
  await page.goto('http://localhost:3000/teste-agentes');
  await page.getByRole('button',{name:'Investigar próximo evento',exact:true}).click();
  await page.getByRole('button',{name:'Quero ir pra Copacabana',exact:true}).click();
  await page.getByText('Destino usado:',{exact:false}).waitFor();
  assert(await page.locator('.route-result').count()===3);
  await page.getByRole('button',{name:/Mostrar mais opções/}).click();assert(await page.locator('.route-result').count()===8);
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${dir}/teste-${width}.png`,animations:'disabled'});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`overflow teste ${width}`);
  await page.goto('http://localhost:3000/p/2020O00082C0');await page.getByRole('button',{name:'Trajeto',exact:true}).click();
  await page.getByRole('button',{name:'Quero ir pra Copacabana',exact:true}).click();await page.getByText('Destino usado:',{exact:false}).waitFor();
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${dir}/celular-${width}.png`,animations:'disabled'});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`overflow celular ${width}`);
  if(width===390) {
   let confirms=0;
   await page.route('**/api/lembretes',async r=>{if(r.request().method()==='POST'){confirms++;await r.fulfill({json:{ok:true,id:1}});}else await r.fulfill({json:[]});});
   await page.route('**/api/assistente',r=>r.fulfill({json:{...responses[0],cartoes:[],texto:'Preparei uma proposta de lembrete.',proposta_lembrete:{id:'00000000-0000-4000-8000-000000000001',linha:'483',ponto:'2020O00082C0',antecedencia_min:5}}}));
   await page.getByLabel('Sua mensagem').fill('Me lembre da 483');await page.getByRole('button',{name:'Enviar mensagem',exact:true}).click();
   await page.getByRole('button',{name:'Confirmar lembrete',exact:true}).waitFor();assert.equal(confirms,0);
   await page.getByRole('button',{name:'Confirmar lembrete',exact:true}).click();await page.getByRole('button',{name:'Lembrete confirmado',exact:true}).waitFor();assert.equal(confirms,1);
   await page.getByLabel('Sua mensagem').fill('Rascunho preservado');
   await page.getByRole('button',{name:'Meu ponto',exact:true}).click();await page.getByRole('button',{name:'Trajeto',exact:true}).click();
   assert.equal(await page.getByLabel('Sua mensagem').inputValue(),'Rascunho preservado');await page.getByRole('button',{name:'Lembrete confirmado',exact:true}).waitFor();assert.equal(await page.locator('.route-result').count(),3);
   await page.getByRole('button',{name:'Lembrete confirmado',exact:true}).scrollIntoViewIfNeeded();
   await page.screenshot({path:`${dir}/lembrete-390.png`,animations:'disabled'});
   await page.route('**/api/assistente',r=>r.fulfill({status:503,json:{erro:'Sem cota no teste; tente novamente mais tarde.'}}));
   await page.getByLabel('Sua mensagem').fill('Outro destino');await page.getByRole('button',{name:'Enviar mensagem',exact:true}).click();await page.getByRole('alert').filter({hasText:'Sem cota no teste'}).waitFor();assert.equal(await page.getByLabel('Sua mensagem').inputValue(),'Outro destino');
   await page.getByRole('button',{name:/tema escuro/i}).click();await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${dir}/celular-escuro-390.png`,animations:'disabled'});
  }
  await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile('reports/agentes-ui.json',JSON.stringify({ok:true,larguras:[320,390,1440],testes:['resultados e paginação','investigação com dossiê','chat no celular','proposta não cria lembrete','confirmação explícita','mensagem preservada em falha','conversa, rascunho e confirmação preservados ao trocar aba','sem overflow','temas claro e escuro'],origem:'Respostas reais dos scripts reproduzidas no navegador; proposta e falha são fixtures explícitas, sem IA adicional.'},null,2));
 console.log('Interface dos agentes verificada em 320, 390 e 1440 px.');
} finally {await browser.close();}
