import type {Local} from './model';
export const ultimateRecords={
 design:{title:['Loyiha konsepsiyasi','Концепция проекта','Architect workspace'],fields:['name','length','width','height','floors','rooms','description']},
 finishPlan:{title:['Pardoz hisobi','Отделка','SmartFinish'],fields:['name','length','width','height','openings','waste','price']},
 electric:{title:['Elektr hisobi','Электрика','SmartElectric'],fields:['name','load','voltage','factor','description']},
 water:{title:['Suv hisobi','Водоснабжение','SmartWater'],fields:['name','fixtures','flow','minutes','description']},
 energy:{title:['Energiya hisobi','Энергия','SmartEnergy'],fields:['name','load','hours','days','price']},
 bim:{title:['BIM obyektlari','Объекты BIM','SmartBIM'],fields:['name','category','length','width','height','quantity','description']},
 document:{title:['Hujjatlar','Документы','SmartDocument'],fields:['name','reference','date','description']},
 warranty:{title:['Kafolatlar','Гарантии','SmartWarranty'],fields:['name','supplier','start','finish','reference','description']},
 crm:{title:['Biznes mijozlari','Клиенты бизнеса','Business CRM'],fields:['name','company','phone','stage','date','description']}
} satisfies Record<string,{title:Local;fields:string[]}>;
export const ultimateViews:Record<string,Local>={
 ultimate:['Loyihalash va biznes','Проектирование и бизнес','Design and business'],
 market:['Qurilish bozori','Строительный рынок','Construction marketplace'],
 vision:['Foto taqqoslash','Сравнение фото','SmartVision'],
 voice:['Ovozli xarajat','Расход голосом','SmartVoice'],
 studioAI:['AI arxitektor va dizayner','ИИ-архитектор и дизайнер','AI Architect & Interior Designer'],
 optimizer:['Byudjetni optimallashtirish','Оптимизация бюджета','SmartOptimizer'],
 enterprise:['Moliya va xaridlar','Финансы и закупки','Enterprise finance & procurement']
};
export const ultimateLabels:Record<string,Local>={
 rooms:['Xonalar','Комнаты','Rooms'],openings:['Teshiklar (m²)','Проёмы (м²)','Openings (m²)'],load:['Quvvat (kW)','Мощность (кВт)','Load (kW)'],voltage:['Kuchlanish (V)','Напряжение (В)','Voltage (V)'],factor:['Quvvat koeffitsiyenti','Коэффициент мощности','Power factor'],fixtures:['Jihozlar soni','Количество приборов','Fixtures'],flow:['Sarf (L/min)','Расход (л/мин)','Flow (L/min)'],minutes:['Foydalanish daqiqalari','Минуты использования','Minutes of use'],hours:['Soat/kun','Часов в день','Hours/day'],days:['Kunlar','Дни','Days'],company:['Kompaniya','Компания','Company'],
 lead:['Yangi','Новый','Lead'],qualified:['Saralangan','Квалифицирован','Qualified'],proposal:['Taklif','Предложение','Proposal'],won:['Yutildi','Выиграно','Won'],lost:['Yutqazildi','Проиграно','Lost']
};
export const marketCategories:Record<string,Local>={
 usta:['Usta bozori','Рынок специалистов','Usta Market'],material:['Material bozori','Рынок материалов','Material Market'],equipment:['Uskuna ijarasi','Аренда техники','Equipment Rent'],architect:['Arxitektor bozori','Рынок архитекторов','Architect Market'],auction:['Auksion','Аукцион','SmartAuction']
};
export const marketStates:Record<string,Local>={
 requested:['So‘rov','Запрос','Requested'],quoted:['Taklif','Предложение','Quoted'],bid:['Stavka','Ставка','Bid'],accepted:['Qabul qilindi','Принято','Accepted'],completed:['Yakunlandi','Завершено','Completed'],cancelled:['Bekor qilindi','Отменено','Cancelled'],declined:['Rad etildi','Отклонено','Declined']
};
