"use strict";
const vue = document.getElementById("vue");
const TABS = [["mobile","Mobile"],["pc","PC"],["comparer","Comparer"],["preuves","Preuves"],["sources","Sources"]];

// Construction DOM sans innerHTML : les saisies et noms de fichiers ne sont jamais interprétés.
function el(tag, props, ...kids) {
  const n = Object.assign(document.createElement(tag), props || {});
  n.append(...kids.filter(k => k !== null && k !== undefined));
  return n;
}
const badge = r => el("span", { className: "badge " + r, title: "Fiabilité " + r, textContent: r });
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } };

function tableau(entetes, lignes) {
  return el("div", { className: "card scroll" }, el("table", null,
    el("thead", null, el("tr", null, ...entetes.map(h => el("th", { textContent: h })))),
    el("tbody", null, ...lignes.map(l => el("tr", null, ...l.map(c => el("td", null, c)))))));
}

function discipline(id) {
  const d = DISCIPLINES[id];
  const cle = "saisie-" + id;
  const coches = lire(cle, []);
  const barre = el("progress", { max: d.saisie.length, value: coches.length });
  barre.setAttribute("aria-label", "Avancement de la saisie");
  const cases = d.saisie.map(([texte, r], i) => {
    const box = el("input", { type: "checkbox", checked: coches.includes(i) });
    box.onchange = () => {
      const s = new Set(lire(cle, []));
      box.checked ? s.add(i) : s.delete(i);
      ecrire(cle, [...s]); barre.value = s.size;
    };
    return el("label", { className: "check" }, box, el("span", null, texte, badge(r)));
  });
  const raz = el("button", { textContent: "Réinitialiser", onclick: () => { ecrire(cle, []); afficher(id); } });

  const conduite = el("ol");
  const choix = el("div", { className: "row" });
  Object.entries(CAS[id]).forEach(([etat, etapes]) => {
    const b = el("button", { textContent: etat, onclick: () => {
      [...choix.children].forEach(x => x.classList.toggle("on", x === b));
      conduite.replaceChildren(...etapes.map(t => el("li", { textContent: t })));
    } });
    choix.append(b);
  });

  const lignes = el("div");
  const filtre = el("input", { type: "search", placeholder: "Filtrer les artefacts…" });
  filtre.setAttribute("aria-label", "Filtrer les artefacts");
  const rendre = () => {
    const q = filtre.value.toLowerCase();
    const res = d.artefacts.filter(a => (a[0] + " " + a[1]).toLowerCase().includes(q));
    lignes.replaceChildren(res.length
      ? tableau(["Artefact", "Contenu et limites"], res.map(a => [el("strong", { textContent: a[0] }), el("span", null, a[1], badge(a[2]))]))
      : el("p", { className: "mute", textContent: "Aucun artefact ne correspond." }));
  };
  filtre.oninput = rendre; rendre();

  return [
    el("h2", { textContent: d.titre }), el("p", { textContent: d.intro }),
    el("h3", { textContent: "Que faire face à l'appareil ?" }),
    el("div", { className: "card" }, choix, conduite),
    el("h3", { textContent: "Checklist de saisie" }),
    el("div", { className: "card" }, barre, ...cases, raz),
    el("h3", { textContent: id === "mobile" ? "Niveaux d'acquisition" : "Ordre de volatilité" }),
    el("p", { className: "card note", textContent: d.niveauxNote }),
    ...d.niveaux.map(([t, x, r]) => el("details", null, el("summary", null, t, badge(r)), el("p", { textContent: x }))),
    el("h3", { textContent: "Artefacts" }), filtre, lignes,
    el("h3", { textContent: "Outils (liste non exhaustive, non testés ici)" }),
    tableau(["Outil", "Usage / licence"], d.outils)
  ];
}

const comparer = () => [
  el("h2", { textContent: "Mobile et PC côte à côte" }),
  tableau(["Critère", "Mobile", "PC"], COMPARAISON),
  el("p", { className: "card", textContent: "Passerelle entre les deux : un ordinateur appairé peut contenir des sauvegardes du téléphone, à analyser selon les deux méthodes." })
];

const sources = () => [
  el("h2", { textContent: "Sources et fiabilité" }),
  el("p", { textContent: "A : norme ou publication officielle. B : éditeur ou laboratoire reconnu. C : non vérifié indépendamment, à recouper avant usage." }),
  tableau(["Note", "Source"], SOURCES.map(([r, t, u]) => [badge(r), el("a", { href: u, textContent: t, rel: "noopener noreferrer", target: "_blank" })])),
  el("p", { className: "card note", textContent: "Les publications NIST et la RFC sont anciennes : le matériel mobile et le chiffrement ont fortement évolué depuis. Elles donnent la méthode, pas les capacités actuelles des outils." })
];

const MAX = 512 * 1024 * 1024;
async function sha256(file) {
  const h = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}
// Neutralise l'injection de formules à l'ouverture dans un tableur.
const csv = v => '"' + String(v).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""') + '"';
const COLS = [["date","Date (UTC)"],["piece","Pièce"],["type","Type"],["agent","Intervenant"],["action","Action"],["fichier","Fichier"],["sha256","SHA-256"]];

function telecharger(nom, type, contenu) {
  const a = el("a", { href: URL.createObjectURL(new Blob([contenu], { type })), download: nom });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function preuves() {
  const champ = (nom, texte, node) => { node.name = nom; node.required = true; return el("label", null, texte, node); };
  const form = el("form", { className: "card" });
  const fichier = el("input", { type: "file" });
  const etat = el("p", { className: "mute" });
  etat.setAttribute("role", "status");
  const ajout = el("button", { type: "submit", textContent: "Ajouter au registre" });
  form.append(el("div", { className: "grid" },
    champ("piece", "Référence de la pièce", el("input", { maxLength: 80 })),
    champ("type", "Type", el("select", null, el("option", { textContent: "Mobile" }), el("option", { textContent: "PC" }))),
    champ("agent", "Intervenant", el("input", { maxLength: 80 })),
    champ("action", "Action", el("input", { maxLength: 200, placeholder: "Saisie, image, transfert…" })),
    el("label", null, "Fichier à empreinter (facultatif, 512 Mio max)", fichier)), el("p", null, ajout), etat);
  const liste = el("div");
  const rendre = () => {
    const r = lire("registre", []);
    liste.replaceChildren(r.length
      ? tableau(COLS.map(c => c[1]), r.map(e => COLS.map(([k]) => k === "sha256" && e[k] ? el("code", { textContent: e[k] }) : e[k])))
      : el("p", { className: "mute", textContent: "Registre vide." }));
  };
  form.onsubmit = async ev => {
    ev.preventDefault();
    const e = Object.fromEntries(new FormData(form));
    const f = fichier.files[0];
    e.date = new Date().toISOString(); e.fichier = ""; e.sha256 = "";
    if (f) {
      if (f.size > MAX) { etat.textContent = "Fichier trop gros pour le navigateur : utilisez sha256sum ou Get-FileHash."; return; }
      ajout.disabled = true; etat.textContent = "Calcul de l'empreinte…";
      try { e.fichier = f.name; e.sha256 = await sha256(f); }
      catch { etat.textContent = "Calcul impossible (ouvrez l'app en HTTPS ou sur localhost)."; return; }
      finally { ajout.disabled = false; }
    }
    ecrire("registre", [...lire("registre", []), e]);
    etat.textContent = "Entrée ajoutée."; form.reset(); rendre();
  };
  rendre();
  return [
    el("h2", { textContent: "Chaîne de conservation" }),
    el("p", { className: "card note", textContent: "Registre d'entraînement : modifiable et stocké dans ce navigateur. Il ne remplace pas un registre signé et n'a pas de valeur probante." }),
    form, liste,
    el("div", { className: "row" },
      el("button", { textContent: "Exporter CSV", onclick: () => telecharger("registre.csv", "text/csv;charset=utf-8",
        "﻿" + [COLS.map(c => csv(c[1])), ...lire("registre", []).map(e => COLS.map(([k]) => csv(e[k])))].map(l => l.join(",")).join("\r\n")) }),
      el("button", { textContent: "Exporter JSON", onclick: () => telecharger("registre.json", "application/json", JSON.stringify(lire("registre", []), null, 2)) }),
      el("button", { textContent: "Effacer le registre", onclick: () => { if (confirm("Effacer tout le registre ?")) { ecrire("registre", []); rendre(); } } }))
  ];
}

const VUES = { mobile: () => discipline("mobile"), pc: () => discipline("pc"), comparer, preuves, sources };
function afficher(id) {
  if (!Object.hasOwn(VUES, id)) id = "mobile";
  vue.className = id;
  vue.replaceChildren(...VUES[id]());
  document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.id === id));
}
document.getElementById("tabs").append(...TABS.map(([id, t]) => {
  const b = el("button", { textContent: t, role: "tab", onclick: () => { location.hash = id; } });
  b.setAttribute("role", "tab"); b.dataset.id = id; return b;
}));
addEventListener("hashchange", () => afficher(location.hash.slice(1)));
afficher(location.hash.slice(1));
