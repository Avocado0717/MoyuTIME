'use strict';

(() => {
  const shopList = document.querySelector('#order-shops');
  const menuTitle = document.querySelector('#menu-title');
  const menuSheet = document.querySelector('#menu-sheet');
  const menuPicture = document.querySelector('#menu-picture');
  const menuDishes = document.querySelector('#menu-dishes');
  const ticketMessage = document.querySelector('#ticket-message');
  const submitButton = document.querySelector('#ticket-submit');
  const local = siteLanguage.text;

  const orders = restaurantMenus.map(() => ({ strokes: [], sent: false }));
  let selected = 0;
  const ink = watchMenuInk(menuSheet, document.querySelector('#menu-ink'), updateSubmit);

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const shopOptions = restaurantMenus.map((_, index) => {
    const option = element('option');
    option.value = String(index);
    shopList.append(option);
    return option;
  });
  shopList.addEventListener('change', () => {
    const index = Number(shopList.value);
    if (selected === index || !restaurantMenus[index]) return;
    selected = index;
    renderMenu();
  });

  function updateSubmit() {
    const { strokes, sent } = orders[selected];
    submitButton.disabled = strokes.length === 0;
    submitButton.textContent = sent ? local('再点一单', 'Order again') : local('提交点单', 'Submit order');
    ticketMessage.hidden = !sent;
    ticketMessage.textContent = sent ? local('✓ 后厨收到啦！', '✓ The kitchen got your order!') : '';
    menuSheet.toggleAttribute('data-submitted', sent);
  }

  function showPaperInk({ width, height, photo }, order) {
    const [a, b, c, d] = photo.transform;
    const corners = [[0, 0], [width, 0], [width, height], [0, height]];
    const polygon = corners.map(([x, y]) =>
      `${(photo.x + a * x + c * y) / photo.width * 100}% ${(photo.y + b * x + d * y) / photo.height * 100}%`);
    menuSheet.style.setProperty('--paper-edge', `polygon(${polygon.join(', ')})`);
    ink.showInk(order.strokes, order.sent ? null : (clientX, clientY) => {
      const bounds = menuSheet.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return false;
      const x = (clientX - bounds.left) * photo.width / bounds.width - photo.x;
      const y = (clientY - bounds.top) * photo.height / bounds.height - photo.y;
      const determinant = a * d - b * c;
      const paperX = (d * x - c * y) / determinant;
      const paperY = (a * y - b * x) / determinant;
      return paperX >= 0 && paperX <= width && paperY >= 0 && paperY <= height;
    });
  }

  function renderMenu() {
    const shop = restaurantMenus[selected];
    const layout = getMenuLayout(shop);
    menuTitle.textContent = local(...shop.name);
    menuPicture.width = layout.photo.width;
    menuPicture.height = layout.photo.height;
    menuPicture.src = `images/${shop.id}-${local('zh', 'en')}.webp`;
    menuDishes.replaceChildren(...shop.sections.map(([zh, en, dishes]) => {
      const section = element('section');
      const list = element('ul');
      list.append(...dishes.map(([name, translation, price]) =>
        element('li', local(`${name}，${price} 元`, `${translation}, ¥${price}`))));
      section.append(element('h3', local(zh, en)), list);
      return section;
    }));
    showPaperInk(layout, orders[selected]);
    updateSubmit();
  }

  submitButton.addEventListener('click', () => {
    const order = orders[selected];
    if (order.sent) {
      order.strokes = [];
      order.sent = false;
      menuSheet.focus();
    } else if (order.strokes.length) {
      order.sent = true;
    }
    showPaperInk(getMenuLayout(restaurantMenus[selected]), order);
    updateSubmit();
  });

  function localizeMenus() {
    shopOptions.forEach((option, index) => {
      const { name, style } = restaurantMenus[index];
      option.textContent = `${local(...name)} · ${local(...style)}`;
    });
    shopList.value = String(selected);
    renderMenu();
  }

  siteLanguage.onChange(localizeMenus);
  localizeMenus();
})();
