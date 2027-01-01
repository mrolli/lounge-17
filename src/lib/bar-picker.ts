import { barDrinks, houseBars, readBars, readStock } from "./bars.ts";
import { ui } from "./i18n.ts";
import { byName } from "./resolve.ts";
import type { Lang } from "./schemas.ts";
import type { SearchIndex } from "./search-index.ts";

const CURRENT = "cocktail-lounge-17:my-bar";
const SAVED = "cocktail-lounge-17:bars";

function required<T extends Element = HTMLElement>(selector: string) {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing bar control: ${selector}`);
  return el;
}

function storage(key: string, value?: unknown): unknown {
  try {
    if (value !== undefined) localStorage.setItem(key, JSON.stringify(value));
    else return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    required("#bar-temporary").hidden = false;
  }
}

export function bindBars(index: SearchIndex, lang: Lang, refresh: () => void) {
  const choice = required<HTMLSelectElement>("#bar-choice");
  const [suggested, personal] = choice.querySelectorAll("optgroup");
  const use = required("#bar-use");
  const remove = required("#bar-delete");
  const form = required<HTMLFormElement>("#bar-save");
  const name = required<HTMLInputElement>("#bar-save input");
  const save = required<HTMLButtonElement>("#bar-save button");
  const preview = required<HTMLDetailsElement>("#bar-preview");
  const tally = required("#bar-preview span");
  const ingredients = required("#bar-preview p");
  const list = required("#bar-preview ul");
  const boxes = document.querySelectorAll<HTMLInputElement>(".my-bar-groups input");
  const known = new Set([...boxes].map((box) => box.value));
  const have = readStock(storage(CURRENT), known);
  const bars = readBars(storage(SAVED), known);
  const stockByOption = new Map<HTMLOptionElement, Set<string>>();
  const drinks = [...index.drinks].sort(byName(lang));
  const links = new Map(
    [...document.querySelectorAll<HTMLAnchorElement>("#results .card")].map((a) => [a.dataset.drink, a.href]),
  );
  const names = new Map(index.terms.map((term) => [term.key, term.name[lang]]));
  const count = (stock: Set<string>) => ui[lang].results(barDrinks(drinks, stock).length);
  const current = choice.options[0];
  const currentLabel = current.text;
  stockByOption.set(current, have);

  function add(group: HTMLOptGroupElement, label: string, stock: Set<string>) {
    const option = new Option(`${label} · ${count(stock)}`, label);
    stockByOption.set(option, stock);
    group.append(option);
    return option;
  }

  function show() {
    const option = choice.selectedOptions[0];
    const stock = stockByOption.get(option) ?? have;
    const matches = barDrinks(drinks, stock);
    form.hidden = option !== current;
    save.disabled = !have.size || !name.value.trim();
    use.hidden = option === current;
    remove.hidden = option.parentElement !== personal;
    current.text = `${currentLabel} · ${count(have)}`;
    tally.textContent = ui[lang].results(matches.length);
    ingredients.textContent = [...stock]
      .map((id) => names.get(`i:${id}`) ?? id)
      .sort((a, b) => a.localeCompare(b, lang))
      .join(" · ");
    list.replaceChildren(
      ...matches.map((drink) => {
        const link = document.createElement("a");
        link.href = links.get(drink.id) ?? `recipes/${drink.id}/`;
        link.textContent = drink.name[lang];
        const li = document.createElement("li");
        li.append(link);
        return li;
      }),
    );
  }

  function updatePersonal(selected?: string) {
    for (const option of personal.querySelectorAll("option")) stockByOption.delete(option);
    personal.replaceChildren();
    current.selected = true;
    personal.hidden = bars.size === 0;
    for (const [label, stock] of bars) {
      const option = add(personal, label, stock);
      if (label === selected) option.selected = true;
    }
    show();
  }

  function storeBars() {
    storage(
      SAVED,
      [...bars].map(([name, ids]) => ({ name, stock: [...ids] })),
    );
  }

  function applyStock() {
    for (const box of boxes) box.checked = have.has(box.value);
    storage(CURRENT, [...have]);
    current.selected = true;
    show();
    refresh();
  }

  for (const bar of houseBars) add(suggested, bar.name[lang], readStock(bar.stock, known));
  updatePersonal();
  choice.addEventListener("change", () => {
    preview.open = true;
    show();
  });
  use.addEventListener("click", () => {
    const stock = stockByOption.get(choice.selectedOptions[0]);
    if (!stock || stock === have) return;
    have.clear();
    for (const id of stock) have.add(id);
    applyStock();
    choice.focus();
  });
  name.addEventListener("input", () => {
    save.disabled = !have.size || !name.value.trim();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const label = name.value.trim();
    if (!label || !have.size) return;
    if (bars.has(label) && !confirm(lang === "de" ? `«${label}» ersetzen?` : `Replace “${label}”?`)) return;
    bars.set(label, new Set(have));
    storeBars();
    name.value = "";
    updatePersonal(label);
    choice.focus();
  });
  remove.addEventListener("click", () => {
    if (choice.selectedOptions[0].parentElement !== personal) return;
    const label = choice.value;
    if (!confirm(lang === "de" ? `«${label}» löschen?` : `Delete “${label}”?`)) return;
    bars.delete(label);
    storeBars();
    updatePersonal();
    choice.focus();
  });
  for (const box of boxes) {
    box.checked = have.has(box.value);
    box.addEventListener("change", () => {
      if (box.checked) have.add(box.value);
      else have.delete(box.value);
      applyStock();
    });
  }
  return have;
}
