# Plateforme Dahira : squelette backend + frontend

Pile : Node.js 20+ / Express 5 / Prisma / PostgreSQL / Zod (backend) et React + TypeScript + Vite (frontend).

## Démarrage

```bash
docker compose up -d                      # PostgreSQL (change le mot de passe dans docker-compose.yml ET backend/.env)
cd backend
cp .env.example .env                      # renseigne DATABASE_URL, JWT_SECRET (32+ car.), SEED_ADMIN_*
npm install
npx prisma migrate dev --name init        # crée les tables
npm run db:seed                           # crée le Dahira et le compte ADMIN
npm test                                  # tests de permissions (sans base)
npm run dev                               # API sur http://localhost:4000

cd ../frontend
npm install
npm run dev                               # http://localhost:5173
```

## Ce que le squelette implémente

| Décision | Où | État |
|---|---|---|
| D-13, D-31 (confidentialité financière) | `shared/permissions.js`, DTO dans `members` et `contributions` | Montants des autres masqués côté serveur |
| D-14 (création de membres) | `POST /api/members` | ADMIN : tout rôle ; autres responsables : MEMBER seulement ; audit |
| D-15 (permission du vice-président) | `PATCH /api/members/:id/finance-access` | ADMIN seul ; effet immédiat (membership relu à chaque requête) ; audit |
| D-19 (échéances) | `shared/status.js` | Statut calculé côté serveur (PARTIAL/OVERDUE/PAID) |
| Paiement concurrent d'une cotisation | `POST /api/contributions/:id/payments` | Transaction, `SELECT … FOR UPDATE`, idempotence par `reference`, audit |
| Mono-Dahira | `shared/auth.middleware.js` | L'organisation vient du membership du jeton, jamais du client |

## Ce qui n'est PAS inclus (à développer)

Dépenses (D-07, D-16, D-17), dettes et remboursements (D-22 à D-30), contre-écritures (D-18), solde d'ouverture (D-21), justificatifs avec contrôle réel du type de fichier (D-20), contestations, événements, notifications, abonnements, refresh token en cookie HttpOnly + CSRF, limitation du débit sur la connexion, tâche planifiée pour passer les cotisations à `OVERDUE` en base (le statut affiché est déjà calculé à la lecture), export et rapports.

## Points à valider (propositions, pas des décisions)

1. `canRecordPayments` / `canCreateContribution` : réservés à ADMIN, PRESIDENT, FINANCIAL_MANAGER (même population que D-26). Aucune décision D-13..D-31 ne le fixe pour les cotisations.
2. SECRETARY_GENERAL et ORGANIZER voient leurs propres montants (règle générale « chacun voit les siens »). D-13 ne le précise pas.
3. Montants en `Int` (XOF). L'arbitrage Int/BigInt de la conception reste à faire.
4. `schema.prisma` est un schéma minimal autonome : il doit être réconcilié avec celui de `perle-mobile-api`.
5. Vérifie sur les sites officiels que les versions de Prisma, Express et React choisies te conviennent.

## Statut de vérification

Exécuté : 5 tests de permissions (réussis), contrôle de syntaxe du backend, compilation TypeScript et build Vite du frontend.
Non exécuté : `prisma validate/migrate`, démarrage de l'API contre PostgreSQL, parcours complet dans le navigateur. À faire sur ta machine avant toute utilisation.
