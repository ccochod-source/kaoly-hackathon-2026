export type Job = {
  ready?: any;
  history?: {at:string;action:string}[];
  demo?:boolean;
  advisorVersion?:number;
  id: string;
  day: string;
  slot: string;
  city: string;
  name: string;
  address: string;
  tech: string;
  person: string;
  days: number[];
  kind: string;
  priority: string;
  stage: string;
  part: string;
  unit: string;
  model: string;
  place: string;
  note: string;
  quote?: number;
  accepted?: boolean;
};
export type Props = {
  rows: Job[];
  job: Job;
  select: (j: Job) => void;
  save: (
    j: Job,
    change: {
      tech?: string;
      stage?: string;
      note?: string;
      quote?: number;
      accepted?: boolean;
    },
  ) => Promise<boolean>;
  create: (fields: {
    name: string;
    address: string;
    unit: string;
    note: string;
  }) => Promise<boolean>;
  role: string;
  setRole: (s: string) => void;
  tab: string;
  go: (s: string) => void;
  city: string;
  setCity: (s: string) => void;
  dark: boolean;
};
export const roles = ["Dirigeant", "Collaborateur", "Technicien", "Client"];
export const tabs = [
  "Accueil",
  "Carte",
  "Appels",
  "Planning",
  "Interventions",
  "Techniciens",
  "Stocks",
  "Clients",
  "Devis",
  "Contrats",
  "Facturation",
  "Résultats",
  "Opportunités",
  "Relances",
  "Rentabilité",
  "Trésorerie",
  "Prévisions",
  "Performance",
  "Recommandations",
  "Paramètres",
];
