// Actual html2canvas 1.4.1 with pinned bytes; network denied except local fixture replay.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { createHash } = require('node:crypto');
const rendererUrl = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
const rendererSha = 'e87e550794322e574a1fda0c1549a3c70dae5a93d9113417a429016838eab8cb';
const formats = [
  ['igFeed','lucky-store-instagram-feed',1080,1350],
  ['igStory','lucky-store-instagram-story',1080,1920],
  ['fbCover','lucky-store-facebook-cover',1640,624],
];
const base = path.join(__dirname, '../skills/lucky-store-design-system/templates');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function load(context, file) {
  const page = await context.newPage();
  await page.goto(pathToFileURL(path.join(base, file)).href, {waitUntil:'load'});
  assert.equal(await page.evaluate(() => typeof window.html2canvas), 'function');
  return page;
}
async function fixture(page) {
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 600;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#be173f'; ctx.fillRect(0, 0, 300, 600);
    ctx.fillStyle = '#135ac2'; ctx.fillRect(300, 0, 600, 600);
    ctx.fillStyle = '#1e9d57'; ctx.fillRect(900, 0, 300, 600);
    const url = canvas.toDataURL('image/png');
    await Promise.all([...document.querySelectorAll('img')].map(async img => {
      img.src = url;
      await img.decode();
    }));
    // Simulate an operator-configured flyer: interior fixture only, never shipped copy.
    const wa = document.querySelector('.footer-whatsapp');
    if (wa) wa.textContent = 'WhatsApp: +880 1712-345678';
  });
}
async function flyerFixture(page) {
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 600;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#135ac2'; ctx.fillRect(0, 0, 1200, 600);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const url = 'https://images.luckystore1947.com/qualification/catalog-product.png';
  await page.route(url, route => route.fulfill({status:200,contentType:'image/png',
    headers:{'access-control-allow-origin':'*'}, body:Buffer.from(image,'base64')}));
  await page.evaluate(async url => {
    await Promise.all([...document.querySelectorAll('#flyerCanvas img')].map(async img => {
      img.crossOrigin = 'anonymous';
      img.src = url;
      await img.decode();
    }));
    document.querySelector('.footer-whatsapp').textContent = 'WhatsApp: +880 1812-345679';
    document.getElementById('catalogVerified').checked = true;
    document.querySelectorAll('.product-card').forEach(card => {
      const currentText = card.querySelector('.product-price').textContent;
      const current = Number(currentText.replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - '০'.charCodeAt(0))).replace(/\D/g, ''));
      card.querySelector('.product-old').textContent = `(was ৳${current + 10})`;
      card.querySelector('.discount-badge').textContent = '৳10 ছাড়';
    });
  }, url);
}
async function capture(page, action, name, w, h) {
  const [download] = await Promise.all([
    page.waitForEvent('download', {timeout:30000}), action()
  ]);
  assert.equal(download.suggestedFilename(), name + '.png');
  const bytes = await fs.readFile(await download.path());
  assert.equal(bytes.subarray(0,8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16), w);
  assert.equal(bytes.readUInt32BE(20), h);
  const pixels = await page.evaluate(async ({url,w,h}) => {
    const image = new Image(); image.src = url; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d'); ctx.drawImage(image,0,0);
    const data = ctx.getImageData(0,0,w,h).data;
    let opaque = 0, blue = 0, red = 0, green = 0, dark = 0, yellow = 0;
    for(let i=0;i<data.length;i+=4) {
      const [r,g,b,a] = [data[i],data[i+1],data[i+2],data[i+3]];
      if(a>240) opaque++;
      if(Math.abs(r-19)<5 && Math.abs(g-90)<5 && Math.abs(b-194)<5 && a>240) blue++;
      if(Math.abs(r-190)<5 && Math.abs(g-23)<5 && Math.abs(b-63)<5 && a>240) red++;
      if(Math.abs(r-30)<5 && Math.abs(g-157)<5 && Math.abs(b-87)<5 && a>240) green++;
      if(r<50 && g<50 && b<50 && a>240) dark++;
      if(r>220 && g>150 && g<220 && b<100 && a>240) yellow++;
    }
    return {opaque,blue,red,green,dark,yellow};
  }, {url:'data:image/png;base64,'+bytes.toString('base64'),w,h});
  assert.ok(pixels.opaque > w*h*.9, JSON.stringify(pixels));
  assert.ok(pixels.dark > 100 || pixels.yellow > 100, 'Missing design content');
  if (process.env.LS_RENDER_EVIDENCE_DIR) await fs.writeFile(path.join(process.env.LS_RENDER_EVIDENCE_DIR, name+'.png'), bytes);
  return {hash:hash(bytes), pixels};
}
(async () => {
  assert.ok(process.env.HTML2CANVAS_PATH, 'Set HTML2CANVAS_PATH to the pinned 1.4.1 CDN bytes');
  const renderer = await fs.readFile(process.env.HTML2CANVAS_PATH);
  assert.equal(hash(renderer), rendererSha);
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH, headless:true, args:['--disable-background-networking']});
  try {
    const context = await browser.newContext({acceptDownloads:true, viewport:{width:1400,height:1000}});
    await context.route(/^https?:/, route => route.request().url() === rendererUrl
      ? route.fulfill({status:200,contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:renderer})
      : route.abort());
    for (const [file,name] of [
      ['weekly-deals-flyer.html','lucky-store-weekly-deals-flyer'],
      ['ice-cream-campaign-flyer.html','lucky-store-ice-cream-campaign-flyer']
    ]) {
      const page = await load(context,file);
      const alerts = [];
      page.on('dialog', dialog => { alerts.push(dialog.message()); dialog.dismiss(); });
      const accepted = [
        'https://images.luckystore1947.com/catalog/item.webp',
        'https://images.luckystore1947.com:443/catalog/item.webp',
      ];
      const rejected = [
        'https://evil.com/via.placeholder.com', 'https://via.placeholder.com.evil.com/item.png',
        'https://images.luckystore1947.com.evil.com/item.png',
        'https://evil.com/images.luckystore1947.com/item.png',
        'https://images.luckystore1947.com@evil.com/item.png',
        'https://evil.com@images.luckystore1947.com/item.png',
        'http://images.luckystore1947.com/item.png', 'javascript:alert(1)',
        'data:image/png;base64,AAA', '//images.luckystore1947.com/item.png',
        '/catalog/item.png', 'https://images.luckystore1947.com:8443/item.png',
        'https://via.placeholder.com/150.png',
        'https://images.luckystore1947.com/catalog/sample.png',
      ];
      for (const url of accepted) assert.equal((await page.evaluate(url => validateImageUrl(url), url)).valid, true, `${file}: ${url}`);
      for (const url of rejected) assert.equal((await page.evaluate(url => validateImageUrl(url), url)).valid, false, `${file}: ${url}`);
      assert.ok((await page.evaluate(() => exportBlockers())).some(p => p.includes('unconfigured')));
      await assert.rejects(page.evaluate(() => exportPNG()), /Cannot export yet/);
      await flyerFixture(page);
      assert.deepEqual(await page.evaluate(() => exportBlockers()), []);
      await page.locator('.product-card .discount-badge').first().evaluate(el => el.textContent = '৳999 ছাড়');
      assert.ok((await page.evaluate(() => exportBlockers())).some(p => p.includes('old price minus')));
      await page.locator('.product-card .discount-badge').first().evaluate(el => el.textContent = '৳10 ছাড়');
      await page.locator('#catalogVerified').uncheck();
      assert.ok((await page.evaluate(() => exportBlockers())).some(p => p.includes('Verify product names')));
      await page.locator('#catalogVerified').check();
      await page.locator('.featured-img').first().click();
      assert.equal(await page.locator('#imagePicker').getAttribute('role'), 'dialog');
      assert.equal(await page.locator('#imagePicker').getAttribute('aria-modal'), 'true');
      assert.equal(await page.evaluate(() => document.activeElement.classList.contains('close-modal')), true);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#imagePicker').evaluate(el => el.style.display), 'none');
      assert.equal(await page.evaluate(() => document.activeElement.classList.contains('featured-img')), true);
      await page.locator('.footer-whatsapp').evaluate(el => el.textContent = 'WhatsApp: 000000000000');
      assert.ok((await page.evaluate(() => exportBlockers())).some(p => p.includes('WhatsApp')));
      await page.locator('.footer-whatsapp').evaluate(el => el.textContent = 'WhatsApp: +880 1712-345678');
      assert.ok((await page.evaluate(() => exportBlockers())).some(p => p.includes('WhatsApp')));
      await page.locator('.footer-whatsapp').evaluate(el => el.textContent = 'WhatsApp: +880 1812-345679');
      await page.locator('#flyerCanvas img').first().evaluate(el => el.src = 'https://via.placeholder.com/sample.png');
      assert.ok((await page.evaluate(() => exportBlockers())).some(p => p.includes('Invalid image URL')));
      await page.locator('#flyerCanvas img').first().evaluate(el => el.src = 'https://images.luckystore1947.com/qualification/catalog-product.png');
      await page.locator('#flyerCanvas img').first().evaluate(el => el.decode());
      await page.locator('#flyerCanvas img').first().evaluate(el => el.src = 'https://images.luckystore1947.com/qualification/missing.png');
       await assert.rejects(page.evaluate(() => exportPNG()), /Cannot export yet|source image could not be decoded|source image cannot be decoded/i);
      await page.locator('#flyerCanvas img').first().evaluate(el => el.src = 'https://images.luckystore1947.com/qualification/catalog-product.png');
      await page.locator('#flyerCanvas img').first().evaluate(el => el.decode());
      await page.evaluate(() => { window.__savedRenderer = window.html2canvas; window.html2canvas = async () => { throw new Error('synthetic renderer failure'); }; });
      await assert.rejects(page.evaluate(() => exportPNG()), /synthetic renderer failure/);
      assert.ok(alerts.at(-1).includes('check that catalog images load with CORS access'), alerts.at(-1));
      await page.evaluate(() => { window.html2canvas = window.__savedRenderer; delete window.__savedRenderer; });
      const size = await page.locator('#flyerCanvas').evaluate(el => ({w:Math.ceil(el.getBoundingClientRect().width*2),h:Math.ceil(el.getBoundingClientRect().height*2)}));
      const result = await capture(page,()=>page.evaluate(()=>exportPNG()),name,size.w,size.h);
      console.log('PASS actual renderer',file,size,result.pixels);
      await page.close();
    }
    const page = await load(context,'social-media-kit.html');
    for (const [id,width,height] of [['igFeed',340,421],['igStory',254,438],['fbCover',344,141]]) {
      const measured = await page.locator('#'+id).locator('..').evaluate(el => {
        const box = el.getBoundingClientRect();
        return {width:box.width,height:box.height};
      });
      assert.deepEqual(measured,{width,height},`Preview wrapper: ${id}`);
    }
    assert.equal(await page.locator('#fbCover .wordmark').innerText(), 'LUCKY STORE ●');
    // A missing image must fail visibly, with no download or mutation of preview.
    let downloads = 0;
    page.on('download',()=>downloads++);
    const snapshot = () => page.locator('#igFeed').evaluate(el => ({style:el.getAttribute('style'),html:el.innerHTML,frames:document.querySelectorAll('iframe.html2canvas-container').length}));
    const initial = await snapshot();
    await assert.rejects(page.evaluate(()=>downloadTemplate('igFeed','bad',1080,1350)), /placeholder/);
    await page.locator('#downloadAllButton').click();
    await page.waitForFunction(()=>document.getElementById('exportStatus').textContent.includes('Export stopped'));
    assert.equal(await page.locator('#downloadAllButton').isEnabled(), true);
    assert.equal(downloads,0);
    assert.deepEqual(await snapshot(),initial);
    await fixture(page);
    for (const [id,name,w,h] of formats) {
      const before = await page.locator('#'+id).evaluate(el=>({style:el.getAttribute('style'),html:el.innerHTML}));
      const result = await capture(page,()=>page.evaluate(({id,name,w,h})=>downloadTemplate(id,name,w,h),{id,name,w,h}),name,w,h);
      assert.ok(result.pixels.blue > w*h*.1, 'Product photo missing: '+id+JSON.stringify(result.pixels));
      // Story is a tall centered crop: only the central blue band should remain.
      if(id==='igStory') assert.ok(result.pixels.red+result.pixels.green < w*h*.01, 'object-fit cover crop failed');
      assert.deepEqual(await page.locator('#'+id).evaluate(el=>({style:el.getAttribute('style'),html:el.innerHTML})),before);
      console.log('PASS social export',id,w,h,result.pixels);
      if(id==='igFeed') {
        await page.locator('#igFeed h3').evaluate(el=>el.textContent='EDITED QUALIFICATION TEXT');
        const changed = await capture(page,()=>page.evaluate(()=>downloadTemplate('igFeed','edited-fixture',1080,1350)),'edited-fixture',w,h);
        assert.notEqual(changed.hash,result.hash,'Editable text did not change export');
        console.log('PASS live editable text included');
      }
    }
    const beforeError = await snapshot();
    await page.evaluate(()=>{window.__savedRenderer=window.html2canvas; window.html2canvas=async()=>{throw new Error('synthetic renderer failure');};});
    await assert.rejects(page.evaluate(()=>downloadTemplate('igFeed','bad',1080,1350)),/synthetic renderer failure/);
    assert.deepEqual(await snapshot(),beforeError);
    assert.equal(downloads,4);
    await page.evaluate(()=>{window.html2canvas=window.__savedRenderer; delete window.__savedRenderer;});
    // Force a real onclone failure after the renderer has created its iframe.
    await page.locator('#igFeed img').evaluate(img=>{img.style.display='none';});
    const beforeCloneFailure = await snapshot();
    await assert.rejects(page.evaluate(()=>downloadTemplate('igFeed','bad',1080,1350)),/invalid layout dimensions/);
    assert.deepEqual(await snapshot(),beforeCloneFailure);
    assert.equal(downloads,4);
    await page.locator('#igFeed img').evaluate(img=>{img.style.removeProperty('display');});
    // Exercise the real UI batch flow and verify that recovery allows all 3 downloads.
    const batch = [];
    const collect = download=>batch.push(download);
    page.on('download',collect);
    await page.locator('#downloadAllButton').click();
    await page.waitForFunction(()=>document.getElementById('exportStatus').textContent==='Exported all three PNGs.',{},{timeout:60000});
    await page.waitForFunction(()=>!document.getElementById('downloadAllButton').disabled);
    page.off('download',collect);
    assert.equal(batch.length,3);
    for (let i=0;i<formats.length;i++) {
      const [,name,w,h] = formats[i];
      const bytes = await fs.readFile(await batch[i].path());
      assert.equal(batch[i].suggestedFilename(),name+'.png');
      assert.equal(bytes.readUInt32BE(16),w);
      assert.equal(bytes.readUInt32BE(20),h);
    }
    assert.equal(await page.locator('iframe.html2canvas-container').count(),0);
    console.log('PASS real clone-failure cleanup, missing-image guard, batch recovery 3/3; real CDN bytes replayed locally; remote fonts NOT_RUN');
    await page.close();
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
