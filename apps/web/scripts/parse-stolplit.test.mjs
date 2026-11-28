import assert from "node:assert/strict";
import test from "node:test";
import { parseProduct } from "./parse-stolplit.mjs";

const html = `
<html><body>
  <h1>Стол придиванный Юма <span>(Графит)</span> Код I0000472695</h1>
  <meta itemprop="name" content="СТОЛПЛИТ">
  <meta itemprop="sku" content="I0000472695">
  <meta itemprop="price" content="5337">
  <meta itemprop="priceCurrency" content="RUB">
  <link itemprop="availability" href="https://schema.org/InStock">
  <div class="table__item">
    <h4 class="table__title">Размеры</h4>
    <div class="table--tr">
      <div class="table--td"><div class="table--td__content">Размер</div></div>
      <div class="table--td"><div class="table--td__content"><span class="gray">Ш</span> 39.2 X <span class="gray">В</span> 64.3 X <span class="gray">Г</span> 39.2 см</div></div>
    </div>
  </div>
  <div class="table__item">
    <h4 class="table__title">Материалы</h4>
    <div class="table--tr">
      <div class="table--td"><div class="table--td__content">Материал</div></div>
      <div class="table--td"><div class="table--td__content">МДФ, Металл</div></div>
    </div>
  </div>
</body></html>`;

test("parseProduct: карточка Столплита → конфиг в миллиметрах", () => {
  const item = parseProduct(html, "https://www.stolplit.ru/internet-magazin/kupit/121457704-stol-pridivannyy-yuma/grafit4646/");
  assert.equal(item.id, "stolplit-I0000472695");
  assert.equal(item.title, "Стол придиванный Юма (Графит)");
  assert.equal(item.category, "Столы");
  assert.equal(item.widthMm, 392);
  assert.equal(item.depthMm, 392);
  assert.equal(item.heightMm, 643);
  assert.equal(item.priceRub, 5337);
  assert.equal(item.material, "metal");
  assert.equal(item.materialRaw, "МДФ, Металл");
  assert.equal(item.availability, "В наличии");
  assert.equal(item.url.includes("?"), false);
});

test("parseProduct: карточка без габаритов не попадает в каталог", () => {
  assert.throws(
    () => parseProduct("<h1>Стол без размеров</h1><meta itemprop=\"sku\" content=\"1\">", "https://www.stolplit.ru/internet-magazin/kupit/stol/"),
    /габаритов/,
  );
});

test("parseProduct: фурнитура не попадает в каталог", () => {
  assert.throws(
    () => parseProduct("<h1>Ручка для шкафа</h1><meta itemprop=\"sku\" content=\"1\">", "https://www.stolplit.ru/internet-magazin/kupit/ruchka/"),
    /не готовое изделие/,
  );
});
