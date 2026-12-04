import type {Local} from './model';
export const titanRecords={
 blueprint:{title:['Chizma skaneri','Сканер чертежей','AI Blueprint Scanner'],fields:['name','length','width','description']},
 receipt:{title:['Chek skaneri','Распознавание чеков','SmartReceipt OCR'],fields:['name','supplier','reference','date','amount','description']},
 purchase:{title:['Xaridlar','Закупки','SmartPurchase'],fields:['name','supplier','reference','date','materialId','quantity','price']},
 payroll:{title:['Ish haqi','Оплата труда','SmartSalary'],fields:['name','reference','date','workerId','amount']},
 inspection:{title:['Tekshiruvlar','Инспекции','SmartInspector'],fields:['name','date','assignee','status','description']},
 quality:{title:['Sifat nazorati','Контроль качества','SmartQuality'],fields:['name','date','assignee','status','description']},
 tender:{title:['Tenderlar','Тендеры','SmartTender'],fields:['name','contractor','reference','date','amount','status','description']},
 contract:{title:['Shartnomalar','Договоры','SmartContract PDF'],fields:['name','contractor','reference','date','amount','status','description']},
 passport:{title:['Loyiha pasporti','Паспорт проекта','SmartPassport'],fields:['name','reference','date','description']},
 site:{title:['Obyekt xaritasi','Карта объектов','SmartMap'],fields:['name','latitude','longitude','description']},
 house:{title:['3D uy modeli','3D-модель дома','SmartHouse 3D'],fields:['name','length','width','floors','height']}
} satisfies Record<string,{title:Local;fields:string[]}>;
export const titanViews:Record<string,Local>={
 titan:['Obyekt operatsiyalari','Работа на объекте','Site operations'],
 forecast:['Prognoz va investorlar','Прогноз и инвесторы','SmartForecast / Investor Mode'],
 fraud:['Xarajatlar tekshiruvi','Проверка расходов','SmartFraud'],
 integrations:['Ob-havo va Telegram','Погода и Telegram','SmartWeather / SmartTelegram'],
 backup:['Zaxira nusxasi','Резервная копия','SmartBackup']
};
export const titanLabels:Record<string,Local>={
 length:['Uzunlik (m)','Длина (м)','Length (m)'],width:['Eni (m)','Ширина (м)','Width (m)'],height:['Qavat balandligi (m)','Высота этажа (м)','Floor height (m)'],floors:['Qavatlar','Этажи','Floors'],
 latitude:['Kenglik','Широта','Latitude'],longitude:['Uzunlik koordinatasi','Долгота','Longitude'],reference:['Hujjat raqami','Номер документа','Document reference'],materialId:['Ombordagi material','Материал на складе','Inventory material'],workerId:['Xodim','Работник','Worker'],assignee:['Mas’ul','Ответственный','Assignee'],
 status:['Holat','Статус','Status'],open:['Ochiq','Открыто','Open'],closed:['Yopilgan','Закрыто','Closed'],pass:['Mos','Пройдено','Pass'],fail:['Mos emas','Не пройдено','Fail'],pending:['Kutilmoqda','Ожидает','Pending'],submitted:['Topshirilgan','Подано','Submitted'],shortlisted:['Saralangan','В шорт-листе','Shortlisted'],awarded:['G‘olib','Присуждено','Awarded'],rejected:['Rad etilgan','Отклонено','Rejected'],draft:['Qoralama','Черновик','Draft'],active:['Amalda','Действует','Active']
};
export const statuses:Record<string,string[]>={
 inspection:['open','closed'],quality:['pending','pass','fail'],tender:['submitted','shortlisted','awarded','rejected'],contract:['draft','active','closed']
};
export const financialKinds=['receipt','purchase','payroll'];
