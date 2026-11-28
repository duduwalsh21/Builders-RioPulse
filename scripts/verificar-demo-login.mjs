import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from '@playwright/test';
const base='http://localhost:3000',stop='2020O00082C0',dir='.impeccable/review/demo-login';
const browser=await chromium.launch({executablePath:'/tmp/rio-pulse-browsers/chromium-1255/chrome-linux64/chrome',args:['--no-sandbox']});
const errors=[];
const overflow=async page=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`overflow em ${page.url()}`);
try{
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/');await page.waitForURL('**/login');
  await overflow(page);
  await page.getByLabel('Senha',{exact:true}).fill('senha-errada');
  await page.getByRole('button',{name:'Entrar como passageiro',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'Confira o e-mail'}).waitFor();
  assert.equal(await page.getByLabel('Senha',{exact:true}).inputValue(),'senha-errada');
  await page.getByLabel('Senha',{exact:true}).fill('demo123');
  await page.getByRole('button',{name:'Entrar como passageiro',exact:true}).click();
  await page.waitForURL(`**/p/${stop}`);await page.getByRole('button',{name:'Trocar perfil',exact:true}).waitFor();
  let response=await context.request.post(base+'/api/cenarios-demo',{data:{cenario:'acidente',acao:'ativar'}});
  assert.equal(response.status(),403);
  await page.goto(base+'/');await page.waitForURL(`**/p/${stop}`);
  await page.getByRole('button',{name:'Trocar perfil',exact:true}).click();await page.waitForURL('**/login');
  await page.getByRole('button',{name:'Prefeitura',exact:true}).click();
  assert.equal(await page.getByLabel('E-mail de demonstração').inputValue(),'prefeitura@demo.local');
  await page.getByRole('button',{name:'Entrar como prefeitura',exact:true}).click();
  await page.waitForURL(base+'/');
  await page.getByRole('button',{name:'Abrir cenários da demo',exact:true}).click();
  await page.getByRole('heading',{name:'Cenários de mobilidade'}).waitFor();
  const row=page.locator('.scenario-row').filter({hasText:'Acidente no entorno'});
  if(await row.getByRole('button',{name:'Simular acidente',exact:true}).count())await row.getByRole('button',{name:'Simular acidente',exact:true}).click();
  await row.getByRole('button',{name:'Revisar evento',exact:true}).waitFor();
  // Ativar abre o dossiê; manter a lista visível para testar a navegação.
  const close=page.getByRole('button',{name:/Fechar.*(evento|dossiê|ocorrência)|Fechar painel/i});
  if(await close.count())await close.first().click();
  await overflow(page);await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`${dir}/cenarios-${width}.png`,fullPage:true,animations:'disabled'});
  response=await context.request.post(base+'/api/cenarios-demo',{data:{cenario:'acidente',acao:'ativar'}});
  assert.equal(response.status(),200);const event=(await response.json()).evento;
  response=await context.request.post(base+'/api/cenarios-demo',{data:{cenario:'acidente',acao:'ativar'}});
  assert.equal((await response.json()).evento.id,event.id);
  response=await context.request.get(base+`/api/chegadas/${stop}`);const state=await response.json();
  assert.ok(state.chegadas.some(p=>p.atraso_simulado_min===12));
  assert.ok(!state.avisos.some(a=>a.texto.includes('acidente')),'Cenário não deve publicar sozinho.');
  await row.getByRole('button',{name:'Revisar evento',exact:true}).click();
  await page.getByRole('button',{name:'Preparar aviso simulado',exact:true}).click();
  assert.ok((await page.getByLabel('Texto do aviso').inputValue()).startsWith('Simulação:'));
  assert.equal(await page.getByRole('button',{name:'Aprovar e publicar',exact:true}).isEnabled(),true);
  // O teste prepara o rascunho e preserva a aprovação para o apresentador.
  await page.goto(base+'/');
  await page.getByRole('button',{name:'Ver Ponto Vivo',exact:true}).click();
  await page.locator('iframe[title="Prévia do painel Ponto Vivo"]').waitFor();
  await page.frameLocator('iframe[title="Prévia do painel Ponto Vivo"]').getByText('dados mockados',{exact:false}).first().waitFor();
  await overflow(page);
  const preview=page.frameLocator('iframe[title="Prévia do painel Ponto Vivo"]');
  assert(await preview.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow dentro da prévia');
  await page.screenshot({path:`${dir}/previa-${width}.png`,fullPage:true,animations:'disabled'});
  await page.getByRole('button',{name:'Trocar perfil',exact:true}).click();await page.waitForURL('**/login');
  await page.getByRole('button',{name:'Entrar como passageiro',exact:true}).click();await page.waitForURL(`**/p/${stop}`);
  await page.getByText(/atraso simulado\. Dados mockados/).waitFor();
  await overflow(page);await page.screenshot({path:`${dir}/passageiro-${width}.png`,fullPage:true,animations:'disabled'});
  if(width===390){
   await page.getByRole('button',{name:'Trocar perfil',exact:true}).click();await page.waitForURL('**/login');
   await page.getByRole('button',{name:'Prefeitura',exact:true}).click();
   await page.getByRole('button',{name:'Passageiro',exact:true}).click();
   assert.equal(await page.getByRole('button',{name:'Entrar como passageiro',exact:true}).isEnabled(),true);
   await page.getByRole('button',{name:/Tema escuro/i}).click();
   await page.screenshot({path:`${dir}/login-escuro-390.png`,fullPage:true,animations:'disabled'});
   await page.getByRole('link',{name:'Ver o Ponto Vivo',exact:true}).click();await page.waitForURL(`**/totem/${stop}`);
   await page.getByText(/atraso simulado · dados mockados/).first().waitFor();
   await overflow(page);await page.screenshot({path:`${dir}/ponto-escuro-390.png`,fullPage:true,animations:'disabled'});
  }
  await context.close();
 }
 assert.deepEqual(errors,[]);
 await fs.writeFile('reports/demo-login-ui.json',JSON.stringify({ok:true,larguras:[320,390,1440],chamadas_ia:0,testes:['login inválido preserva entrada','login passageiro e prefeitura','passageiro não opera','troca de perfil','ativação idempotente de acidente','atrasos rotulados no celular e totem','rascunho preparado sem publicação','prévia do Ponto Vivo','totem público sem login','sem overflow e erros JS','tema escuro']},null,2));
 console.log('Login, perfis e cenário verificados nas três larguras. Acidente ficou ativo, pendente de aprovação.');
}finally{await browser.close();}
