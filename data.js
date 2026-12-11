"use strict";
// Fiabilité : A = norme ou publication officielle ; B = éditeur ou laboratoire reconnu ; C = non vérifié indépendamment.
const SOURCES = [
  ["A","NIST SP 800-101 Rev. 1, Guidelines on Mobile Device Forensics (2014)","https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-101r1.pdf"],
  ["A","NIST SP 800-86, Integrating Forensic Techniques into Incident Response (2006)","https://csrc.nist.gov/pubs/sp/800/86/final"],
  ["A","RFC 3227, Guidelines for Evidence Collection and Archiving (2002)","https://www.rfc-editor.org/info/rfc3227/"],
  ["B","Kaspersky Securelist : AmCache artifact","https://securelist.com/amcache-forensic-artifact/117622/"],
  ["B","Cyber Triage : ShimCache and AmCache Forensic Analysis","https://www.cybertriage.com/blog/shimcache-and-amcache-forensic-analysis-2026/"]
];

const DISCIPLINES = {
  mobile: {
    titre: "Forensique mobile",
    intro: "Smartphones, tablettes, cartes SIM/UICC, cartes SD, GPS. Priorité : couper les communications sans altérer l'appareil.",
    saisie: [
      ["Photographier l'écran, les notifications et l'état physique", "A"],
      ["Isoler des réseaux : sac ou enceinte de Faraday de préférence", "A"],
      ["Si mode avion : documenter la manipulation et vérifier que Wi-Fi et Bluetooth sont bien coupés", "A"],
      ["Maintenir alimenté (une batterie isolée avec l'appareil), sans liaison de données non maîtrisée", "A"],
      ["Relever modèle, numéro de série, IMEI visibles", "A"],
      ["Saisir câbles, SIM, cartes SD, ordinateurs appairés, et demander les codes selon le cadre légal", "A"]
    ],
    niveauxNote: "Classification NIST en cinq niveaux : plus on monte, plus c'est technique, long et risqué. « Système de fichiers » est une catégorie courante dans les outils, mais pas un niveau NIST distinct.",
    niveaux: [
      ["1. Extraction manuelle", "Lecture à l'écran, photos ou vidéo. Pas de récupération de données supprimées.", "A"],
      ["2. Extraction logique", "Copie des objets logiques (fichiers, bases) via les interfaces de l'appareil. L'accès au système de fichiers s'y rattache en pratique.", "A"],
      ["3. Hex dumping / JTAG", "Acquisition de la mémoire par un mode de diagnostic ou l'interface de test. Le chiffrement limite fortement l'exploitation.", "A"],
      ["4. Chip-off", "Retrait physique de la puce mémoire. Destructif. Inutile sans clé si le contenu est chiffré.", "A"],
      ["5. Micro read", "Observation au microscope des portes de la mémoire. Réservé aux cas exceptionnels.", "A"]
    ],
    artefacts: [
      ["Messagerie", "SMS/MMS, WhatsApp, Telegram, bases SQLite des applications", "C"],
      ["Appels et contacts", "Journaux d'appels, carnet d'adresses", "A"],
      ["Localisation", "GPS, métadonnées EXIF, antennes relais", "C"],
      ["Web", "Historique, cache, téléchargements", "C"],
      ["Configuration", "plist, XML, JSON, protobuf", "C"],
      ["Santé", "Données d'activité et de santé (sensibles : proportionnalité)", "C"]
    ],
    outils: [["Cellebrite UFED","Commercial"],["Magnet AXIOM","Commercial"],["GrayKey","Réservé aux autorités"],["XRY / XAMN","Commercial"],["MOBILedit","Commercial"],["ADB","Libre"],["ALEAPP / iLEAPP","Libre"],["MobSF","Libre, analyse d'applications"]]
  },
  pc: {
    titre: "Forensique PC (DFIR)",
    intro: "Postes, portables, serveurs, disques, mémoire vive. Priorité : respecter l'ordre de volatilité.",
    saisie: [
      ["Photographier l'écran, les branchements et l'environnement", "A"],
      ["Ne pas éteindre une machine allumée avant d'avoir évalué et collecté le volatil", "A"],
      ["Noter le décalage de l'horloge système par rapport à l'heure de référence", "A"],
      ["Capturer la RAM avec un outil de confiance, vers un support externe", "A"],
      ["Détecter un chiffrement actif (BitLocker, VeraCrypt) avant tout arrêt", "C"],
      ["Imager le disque avec bloqueur d'écriture et calculer l'empreinte SHA-256", "A"]
    ],
    niveauxNote: "Ordre de volatilité d'après l'exemple de la RFC 3227 : collecter du haut vers le bas.",
    niveaux: [
      ["1. Registres et cache", "Changent en permanence.", "A"],
      ["2. Table de routage, cache ARP, processus, statistiques noyau, mémoire", "État vivant du système.", "A"],
      ["3. Systèmes de fichiers temporaires", "Perdus ou réécrits rapidement.", "A"],
      ["4. Disque", "Image bit à bit (Raw/DD ou E01).", "A"],
      ["5. Journalisation et supervision distantes", "Dépend de la rétention du service.", "A"],
      ["6. Configuration physique et topologie réseau", "Peut être modifiée pendant la remise en état.", "A"],
      ["7. Supports d'archive", "Les plus stables.", "A"]
    ],
    artefacts: [
      ["Journaux Windows", "Security.evtx, System.evtx, Application.evtx : authentifications, services", "C"],
      ["Prefetch", "Indice d'exécution et compteur de lancements. Souvent désactivé sur serveur.", "C"],
      ["Amcache", "Surtout une preuve de présence, pas une preuve d'exécution à elle seule. SHA-1 calculé sur les premiers 31 Mio environ.", "B"],
      ["Shimcache", "Preuve d'existence d'un fichier ; ne pas en déduire seul qu'il a été exécuté.", "B"],
      ["UserAssist", "Programmes lancés via l'interface graphique", "C"],
      ["MFT (NTFS)", "Historique des fichiers et horodatages", "C"],
      ["Mémoire", "Injection de code, process hollowing, processus cachés", "C"]
    ],
    outils: [["WinPmem","RAM, libre"],["DumpIt","RAM"],["LiME","RAM Linux, libre"],["Volatility 3","Analyse mémoire, libre"],["FTK Imager","Imagerie"],["Guymager","Imagerie, libre"],["Autopsy / Sleuth Kit","Analyse disque, libre"],["EnCase","Commercial"],["KAPE","Triage"],["Velociraptor","Collecte, libre"],["Plaso","Chronologie, libre"],["Magnet EDD","Détection de chiffrement"]]
  }
};

const COMPARAISON = [
  ["Cibles","Smartphones, tablettes, SIM, SD, GPS","Ordinateurs, serveurs, HDD/SSD, RAM"],
  ["Systèmes","Android, iOS","Windows, Linux, macOS"],
  ["Réflexe de préservation","Isolation radio","Volatilité, puis blocage en écriture"],
  ["Acquisition","Manuelle à micro read","Capture RAM et image disque"],
  ["Obstacles","Verrouillage, chiffrement matériel, diversité des modèles","Chiffrement de disque, volumes, malwares en mémoire"]
];

// Aide à la décision : état de l'appareil -> conduite à tenir
const CAS = {
  mobile: {
    "Allumé et déverrouillé": ["Isoler immédiatement du réseau.","Empêcher le reverrouillage et documenter tout réglage modifié.","Alimenter et faire acquérir sans délai."],
    "Allumé et verrouillé": ["Isoler du réseau.","Ne pas essayer de codes au hasard.","Ne pas éteindre : un redémarrage rend en général les données moins accessibles. Alimenter et confier à un laboratoire."],
    "Éteint": ["Ne pas allumer sur place.","Isoler dans un contenant de Faraday.","Allumer seulement au laboratoire, en environnement isolé."]
  },
  pc: {
    "Allumé, session ouverte": ["Ne pas éteindre.","Capturer la RAM, puis vérifier le chiffrement actif.","Si chiffrement : acquérir à chaud les volumes montés avant l'arrêt."],
    "Allumé, écran verrouillé": ["Ne pas éteindre sans décision documentée.","Évaluer les options d'accès autorisées.","Peser le risque d'activité malveillante (isolation réseau) contre la perte de la mémoire."],
    "Éteint": ["Ne pas démarrer le système d'origine.","Retirer ou booter sur un support forensique avec blocage en écriture.","Imager, calculer l'empreinte, travailler sur la copie."]
  }
};
