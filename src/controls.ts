import { esc } from "./util";

export type SelectOption = { value: string; label: string };

export function selectHtml(name: string, options: SelectOption[], selected = ""): string {
  const current = options.find((option) => option.value === selected) ?? options[0] ?? { value: "", label: "" };
  return `
    <div class="select" data-select>
      <input type="hidden" name="${esc(name)}" value="${esc(current.value)}">
      <button type="button" class="select-btn" aria-haspopup="listbox" aria-expanded="false">
        <span data-select-label>${esc(current.label)}</span>
        <span aria-hidden="true">▾</span>
      </button>
      <ul class="select-menu" hidden role="listbox">
        ${options
          .map(
            (option) => `
          <li>
            <button type="button" role="option" data-value="${esc(option.value)}" aria-selected="${option.value === current.value}">
              ${esc(option.label)}
            </button>
          </li>`,
          )
          .join("")}
      </ul>
    </div>
  `;
}

export function bindControls(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>("[data-select]").forEach((box) => {
    if (box.dataset.bound === "1") return;
    box.dataset.bound = "1";
    const button = box.querySelector<HTMLButtonElement>(".select-btn");
    const menu = box.querySelector<HTMLElement>(".select-menu");
    const hidden = box.querySelector<HTMLInputElement>("input[type=hidden]");
    const label = box.querySelector("[data-select-label]");
    if (!button || !menu || !hidden || !label) return;
    button.addEventListener("click", (event) => {
      event.preventDefault();
      const open = menu.hidden;
      closeAll(root);
      menu.hidden = !open;
      button.setAttribute("aria-expanded", open ? "true" : "false");
    });
    menu.querySelectorAll<HTMLButtonElement>("[data-value]").forEach((option) => {
      option.addEventListener("click", () => {
        hidden.value = option.dataset.value ?? "";
        label.textContent = option.textContent?.trim() ?? "";
        menu.querySelectorAll("[data-value]").forEach((node) => node.setAttribute("aria-selected", "false"));
        option.setAttribute("aria-selected", "true");
        menu.hidden = true;
        button.setAttribute("aria-expanded", "false");
        hidden.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  });
}

function closeAll(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(".select-menu").forEach((menu) => {
    menu.hidden = true;
  });
  root.querySelectorAll<HTMLButtonElement>(".select-btn").forEach((button) => {
    button.setAttribute("aria-expanded", "false");
  });
}

export function closeSelects(root: ParentNode, target: EventTarget | null): void {
  if (target instanceof Node && root instanceof Node) {
    const inside = [...root.querySelectorAll("[data-select]")].some((box) => box.contains(target));
    if (inside) return;
  }
  closeAll(root);
}
