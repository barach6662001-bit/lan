export interface TechCardStep {
  op_type: string;
  title_uk: string;
  title_en: string;
  planned_rate_ha: number;
  fuel_l_ha: number;
  work_usd_ha: number;
  labor_usd_ha: number;
}

export const CROP_MARKET_PRICES_USD_T: Record<string, number> = {
  Corn: 195,
  Wheat: 215,
  Sunflower: 430,
  Soy: 390,
  Rapeseed: 470,
};

export const CROP_COLORS: Record<string, string> = {
  Corn: "#16A34A",
  Wheat: "#D97706",
  Sunflower: "#EAB308",
  Soy: "#0EA5E9",
  Rapeseed: "#8B5CF6",
};

export const CROP_TECH_CARDS: Record<string, TechCardStep[]> = {
  Corn: [
    { op_type: "Tillage", title_uk: "Закриття вологи та культивація", title_en: "Moisture closure & tillage", planned_rate_ha: 0, fuel_l_ha: 9.5, work_usd_ha: 14, labor_usd_ha: 5 },
    { op_type: "Fertilizing", title_uk: "Передпосівне внесення КАС-32", title_en: "Pre-seeding UAN-32 fertilizing", planned_rate_ha: 160, fuel_l_ha: 5.5, work_usd_ha: 9, labor_usd_ha: 4 },
    { op_type: "Seeding", title_uk: "Посів кукурудзи (точний висів)", title_en: "Precision corn seeding", planned_rate_ha: 1.1, fuel_l_ha: 7.0, work_usd_ha: 18, labor_usd_ha: 7 },
    { op_type: "Spraying", title_uk: "Гербіцидний захист (фаза 3-5 листків)", title_en: "Post-emergence herbicide spraying", planned_rate_ha: 1.2, fuel_l_ha: 2.8, work_usd_ha: 8, labor_usd_ha: 3.5 },
    { op_type: "Harvesting", title_uk: "Збирання врожаю комбайном", title_en: "Combine harvesting", planned_rate_ha: 0, fuel_l_ha: 18.0, work_usd_ha: 38, labor_usd_ha: 12 },
  ],
  Wheat: [
    { op_type: "Tillage", title_uk: "Дискування та передпосівний обробіток", title_en: "Disking & seedbed prep", planned_rate_ha: 0, fuel_l_ha: 11.0, work_usd_ha: 16, labor_usd_ha: 5 },
    { op_type: "Seeding", title_uk: "Посів озимої пшениці", title_en: "Winter wheat seeding", planned_rate_ha: 220, fuel_l_ha: 8.0, work_usd_ha: 15, labor_usd_ha: 6 },
    { op_type: "Fertilizing", title_uk: "Ранньовесняне підживлення азотом", title_en: "Early spring nitrogen top-dress", planned_rate_ha: 150, fuel_l_ha: 4.5, work_usd_ha: 8, labor_usd_ha: 3.5 },
    { op_type: "Spraying", title_uk: "Фунгіцидний та інсектицидний захист (Т2)", title_en: "T2 Fungicide & insecticide protection", planned_rate_ha: 0.7, fuel_l_ha: 2.6, work_usd_ha: 8, labor_usd_ha: 3.5 },
    { op_type: "Harvesting", title_uk: "Пряме комбайнування пшениці", title_en: "Direct wheat harvesting", planned_rate_ha: 0, fuel_l_ha: 15.5, work_usd_ha: 34, labor_usd_ha: 11 },
  ],
  Sunflower: [
    { op_type: "Tillage", title_uk: "Весняна культивація під соняшник", title_en: "Spring cultivation", planned_rate_ha: 0, fuel_l_ha: 9.0, work_usd_ha: 13, labor_usd_ha: 4.5 },
    { op_type: "Seeding", title_uk: "Посів соняшнику зі стартовим добривом", title_en: "Sunflower seeding + starter", planned_rate_ha: 0.45, fuel_l_ha: 6.5, work_usd_ha: 16, labor_usd_ha: 6 },
    { op_type: "Spraying", title_uk: "Гербіцидна + борна обробка", title_en: "Herbicide + Boron foliar spray", planned_rate_ha: 1.0, fuel_l_ha: 2.8, work_usd_ha: 8, labor_usd_ha: 3.5 },
    { op_type: "Harvesting", title_uk: "Збирання соняшнику", title_en: "Sunflower harvesting", planned_rate_ha: 0, fuel_l_ha: 14.0, work_usd_ha: 32, labor_usd_ha: 10 },
  ],
  Soy: [
    { op_type: "Tillage", title_uk: "Вирівнювання та культивація", title_en: "Leveling & cultivation", planned_rate_ha: 0, fuel_l_ha: 8.5, work_usd_ha: 13, labor_usd_ha: 4.5 },
    { op_type: "Seeding", title_uk: "Посів сої з інокуляцією", title_en: "Inoculated soy seeding", planned_rate_ha: 115, fuel_l_ha: 7.5, work_usd_ha: 16, labor_usd_ha: 6 },
    { op_type: "Spraying", title_uk: "Гербіцидний захист сої", title_en: "Soy herbicide protection", planned_rate_ha: 1.5, fuel_l_ha: 2.8, work_usd_ha: 8, labor_usd_ha: 3.5 },
    { op_type: "Harvesting", title_uk: "Збирання сої (флекс-жатка)", title_en: "Flex-header soy harvesting", planned_rate_ha: 0, fuel_l_ha: 14.5, work_usd_ha: 33, labor_usd_ha: 10 },
  ],
  Rapeseed: [
    { op_type: "Tillage", title_uk: "Глибоке рихлення та підготовка", title_en: "Deep ripping & prep", planned_rate_ha: 0, fuel_l_ha: 16.0, work_usd_ha: 22, labor_usd_ha: 7 },
    { op_type: "Seeding", title_uk: "Посів озимого ріпаку", title_en: "Winter rapeseed seeding", planned_rate_ha: 0.35, fuel_l_ha: 7.5, work_usd_ha: 16, labor_usd_ha: 6 },
    { op_type: "Spraying", title_uk: "Рістрегуляція + захист від шкідників", title_en: "Growth regulator + pest control", planned_rate_ha: 0.8, fuel_l_ha: 2.8, work_usd_ha: 8, labor_usd_ha: 3.5 },
    { op_type: "Harvesting", title_uk: "Збирання ріпаку (ріпаковий стіл)", title_en: "Rapeseed harvesting", planned_rate_ha: 0, fuel_l_ha: 15.0, work_usd_ha: 36, labor_usd_ha: 11 },
  ],
};
