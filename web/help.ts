const labels: Record<string, string> = {
  ".c-cost":
    "Stars show the Energy cost to summon. Spells have their own limits.",
  ".cp-attr": "Element. Some attacks depend on Light, Dark or Fire.",
  ".c-stats": "Attack determines damage. HP is life. Speed limits movement.",
  ".left": "Units that still have a legal action this Battle Phase.",
  ".trapzone.armed": "An armed trap. Its identity stays hidden until revealed.",
  ".trapzone.spent": "This trap has already triggered.",
  ".hpbar": "Remaining hit points. At zero a unit is normally destroyed.",
  ".phase": "Main phases allow summoning. Battle is for movement and attacks.",
  ".cell.lava": "Lava. Cross on a bridge, fly or use Firewalker.",
  ".cell.bridge": "Bridge. Hold the far side to unlock forward summons.",
  ".badge": "A Talent can unlock this Hero’s special effect.",
  ".ready": "This unit can still act.",
  ".acted": "This unit has spent its action.",
  ".hud.enemy span:last-of-type": "Seconds left to finish the turn.",
  ".pips": "Energy is spent on summons and certain abilities.",
  ".hint": "Suggested next action. Switch Tips off for this duel only.",
  ".anc-hp": "Defend your Ancient. Losing its last HP ends the duel.",
  ".g.inf": "Infection removes a percentage of maximum HP each end phase.",
  ".g.imm": "Movement is blocked. Pinning can also prevent attacks.",
  ".g.imu": "Immune to incoming damage.",
  ".g.eq": "This monster has equipment.",
  ".role.up": "Airborne. Use a ranged attacker or Reach.",
  ".role.down": "On the ground. Melee attacks can reach it.",
  ".role.tl": "Attack type. Melee usually requires adjacency.",
  ".c-name": "Select to read the full card and tactical advice.",
};
export function installHelp(app: HTMLElement, tip: HTMLElement) {
  let timer = 0,
    hide = 0,
    x = 0,
    y = 0,
    consume = false;
  const cancel = () => clearTimeout(timer);
  function find(el: HTMLElement) {
    for (let e: HTMLElement | null = el; e && e !== app; e = e.parentElement) {
      const label = Object.keys(labels).find((k) => e!.matches(k));
      if (e.title || label)
        return [e.title, label ? labels[label] : ""]
          .filter(Boolean)
          .join(" · ");
      if (e instanceof HTMLButtonElement)
        return e.disabled ? "Unavailable during this step" : e.innerText;
    }
    return "";
  }
  function open(el: HTMLElement) {
    const msg = find(el);
    if (!msg) return false;
    tip.textContent = msg;
    tip.style.display = "block";
    tip.style.left =
      Math.max(6, Math.min(x, innerWidth - tip.offsetWidth - 6)) + "px";
    tip.style.top =
      Math.max(
        6,
        Math.min(y - tip.offsetHeight - 12, innerHeight - tip.offsetHeight - 6),
      ) + "px";
    clearTimeout(hide);
    hide = window.setTimeout(() => {delete tip.dataset.held;tip.style.display = "none"}, 3500);
    return true;
  }
  app.addEventListener(
    "pointerdown",
    (e) => {
      consume = false;
      delete tip.dataset.held;tip.style.display="none";
      cancel();
      if (e.pointerType === "mouse") return;
      x = e.clientX;
      y = e.clientY;
      timer = window.setTimeout(() => {
        consume = open(e.target as HTMLElement);
        if(consume)tip.dataset.held="1";
      }, 430);
    },
    true,
  );
  app.addEventListener(
    "pointermove",
    (e) => {
      if (Math.hypot(e.clientX - x, e.clientY - y) > 10) cancel();
    },
    true,
  );
  for (const k of ["pointerup", "pointercancel"])
    document.addEventListener(k, cancel, true);
  app.addEventListener(
    "click",
    (e) => {
      if (consume) {
        e.stopImmediatePropagation();
        e.preventDefault();
        consume = false;
      }
    },
    true,
  );
  app.addEventListener("pointerover", (e) => {
    const el = e.target as HTMLElement;
    if (
      e.pointerType === "mouse" &&
      !el.closest("[title]") &&
      Object.keys(labels).some((k) => el.matches(k))
    ) {
      x = e.clientX;
      y = e.clientY;
      open(el);
    }
  });
  app.addEventListener("pointerout", (e) => {
    if (!tip.dataset.held && e.pointerType === "mouse") tip.style.display = "none";
  });
}
