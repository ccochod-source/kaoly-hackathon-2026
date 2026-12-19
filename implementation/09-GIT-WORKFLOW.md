# Git en parallèle

Origin privé ccochod-source/kaoly-hackathon-2026. Ne pas pousser vers upstream. Nouveau poste Windows, depuis un répertoire parent court dans PowerShell :

```powershell
git clone https://github.com/ccochod-source/kaoly-hackathon-2026.git
Set-Location kaoly-hackathon-2026
git fetch origin
git status -sb
```

Si le dépôt est déjà présent sur un poste, faire seulement git fetch origin, git status -sb et git pull --ff-only sur main propre. Python Windows via py -3, Mac via python3. Node et npm de même version majeure selon le socle C0. Clément seul ouvre codex/integration depuis origin/main et la pousse sur origin. Créer une seule fois chaque worktree depuis le commit commun du plan. Si branche distante existante, la suivre au lieu de la recréer.

Mac, exemple C0 depuis la racine du dépôt :

```sh
git worktree add -b codex/c0-health "/Users/cochod_clement/.codex/worktrees/bo-c0/kaoly-hackathon-2026" origin/main
```

Windows, exemple O0 :

```powershell
git worktree add -b codex/o0-voice ../bo-o0 origin/main
```

Pour chaque agent adapter le chemin et la branche à [la matrice](shared/DEPENDENCIES.md). Vérifier git branch --show-current dans son worktree. N’utiliser aucun fichier .env partagé par Git. Une fois le socle publié, intégrer son SHA communiqué avec git fetch origin puis git merge suivi du SHA. Pas de force-push. C0 fusionne uniquement les SHA relus et testés. Pas de push concurrent sur main. Le binôme garde le front sur des branches séparées et récupère la version validée du socle.
