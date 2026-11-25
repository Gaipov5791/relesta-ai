import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Locale = "ru" | "en";

const dict = {
  title: { ru: "Конвейер постов и атрибуция лидов", en: "Post pipeline & lead attribution" },
  all: { ru: "Все", en: "All" },
  georgia: { ru: "Грузия", en: "Georgia" },
  thailand: { ru: "Таиланд", en: "Thailand" },
  zanzibar: { ru: "Занзибар", en: "Zanzibar" },
  createObject: { ru: "+ Создать объект", en: "+ New property" },
  kGenerated: { ru: "Сгенерировано", en: "Generated" },
  kReview: { ru: "На апруве в TG", en: "Awaiting TG approval" },
  kPublished: { ru: "Опубликовано", en: "Published" },
  kLeads: { ru: "Лидов из каналов", en: "Leads from channels" },
  kConv: { ru: "Конверсия в лид", en: "Lead conversion" },
  cNew: { ru: "Новые объекты", en: "New properties" },
  cGen: { ru: "AI Генерация", en: "AI generation" },
  cReview: { ru: "На проверке в Telegram", en: "Review in Telegram" },
  cSched: { ru: "Запланировано", en: "Scheduled" },
  cLeads: { ru: "Лиды и Атрибуция", en: "Leads & attribution" },
  batches: { ru: "пакета", en: "batches" },
  tips: { ru: "Советы", en: "Tips" },
  market: { ru: "Обзоры рынка", en: "Market reviews" },
  listing: { ru: "Каталог", en: "Catalog" },
  investment: { ru: "Инвестиционный", en: "Investment" },
  lifestyle: { ru: "Лайфстайл", en: "Lifestyle" },
  urgent: { ru: "Спецпредложение", en: "Special offer" },
  educational: { ru: "Образовательный", en: "Educational" },
  photos: { ru: "фото", en: "photos" },
  uploading: { ru: "файлы загружаются", en: "uploading files" },
  today: { ru: "сегодня", en: "today" },
  tomorrow: { ru: "завтра", en: "tomorrow" },
  wentOut: { ru: "вышел", en: "live" },
  emptyObjects: { ru: "Пока нет новых объектов. Добавьте первый — из него соберутся посты.", en: "No new properties yet. Add one to start generating posts." },
  emptyReview: { ru: "Нечего проверять. Запустите генерацию слева.", en: "Nothing to review. Run a generation batch." },
  emptySched: { ru: "Слоты свободны. Одобренные посты появятся здесь.", en: "No slots booked. Approved posts appear here." },
  emptyLeads: { ru: "Лидов пока нет. Они придут из бота по ссылкам в постах.", en: "No leads yet. They arrive from the bot via post links." },
  loadError: { ru: "Не удалось загрузить данные. Проверьте соединение.", en: "Couldn't load data. Check your connection." },
  retry: { ru: "Повторить", en: "Retry" },
  generate: { ru: "Сгенерировать", en: "Generate" },
  generating: { ru: "Генерация…", en: "Generating…" },
  genFor: { ru: "Объект", en: "Property" },
  genGeneral: { ru: "Без объекта (общая тема)", en: "No property (general topic)" },
  genCount: { ru: "Сколько постов", en: "How many posts" },
  genHint: { ru: "Посты придут на проверку на русском и английском.", en: "Posts arrive for review in Russian and English." },
  genDone: { ru: "Посты готовы и отправлены на проверку", en: "Posts are ready for review" },
  cancel: { ru: "Отмена", en: "Cancel" },
  save: { ru: "Сохранить", en: "Save" },
  saved: { ru: "Сохранено", en: "Saved" },
  approve: { ru: "Одобрить и запланировать", en: "Approve & schedule" },
  reject: { ru: "Отклонить", en: "Reject" },
  publishNow: { ru: "Опубликовать сейчас", en: "Publish now" },
  unschedule: { ru: "Вернуть на проверку", en: "Back to review" },
  channel: { ru: "Канал", en: "Channel" },
  slot: { ru: "Время публикации", en: "Publish time" },
  edits: { ru: "правок", en: "edits" },
  disclaimer: { ru: "Дисклеймер", en: "Disclaimer" },
  headline: { ru: "Заголовок", en: "Headline" },
  body: { ru: "Текст поста", en: "Post text" },
  deepLink: { ru: "Ссылка для атрибуции", en: "Attribution link" },
  objName: { ru: "Название", en: "Title" },
  country: { ru: "Страна", en: "Country" },
  location: { ru: "Локация", en: "Location" },
  price: { ru: "Цена", en: "Price" },
  currency: { ru: "Валюта", en: "Currency" },
  yield: { ru: "Доходность, %", en: "Yield, %" },
  notes: { ru: "Заметки риелтора", en: "Agent notes" },
  photosField: { ru: "Фото", en: "Photos" },
  filesField: { ru: "Планировки, видео, документы", en: "Plans, video, documents" },
  create: { ru: "Создать", en: "Create" },
  created: { ru: "Объект добавлен", en: "Property added" },
  delete: { ru: "Удалить", en: "Delete" },
  archive: { ru: "В архив", en: "Archive" },
  genFromObject: { ru: "Сгенерировать посты", en: "Generate posts" },
  lead: { ru: "Лид", en: "Lead" },
  phone: { ru: "Телефон", en: "Phone" },
  noPhone: { ru: "контакт не оставлен", en: "no contact yet" },
  sourcePost: { ru: "Пост-источник", en: "Source post" },
  cta: { ru: "Нажатая кнопка", en: "CTA pressed" },
  lang: { ru: "Язык", en: "Language" },
  status: { ru: "Статус", en: "Status" },
  st_new: { ru: "Новый", en: "New" },
  st_contacted: { ru: "Связались", en: "Contacted" },
  st_qualified: { ru: "Квалифицирован", en: "Qualified" },
  st_won: { ru: "Сделка", en: "Won" },
  st_lost: { ru: "Отказ", en: "Lost" },
  consent: { ru: "Согласие на обработку", en: "Data consent" },
  received: { ru: "Получен", en: "Received" },
  signOut: { ru: "Выйти", en: "Sign out" },
  noAccessTitle: { ru: "Аккаунт ждёт доступа", en: "Your account is waiting for access" },
  noAccessBody: { ru: "Вы вошли, но ещё не добавлены в команду. Попросите администратора открыть вам доступ.", en: "You're signed in but not on the team yet. Ask an admin to give you access." },
  error: { ru: "Что-то пошло не так", en: "Something went wrong" },
  authSignInTitle: { ru: "Вход в Relesta AI", en: "Sign in to Relesta AI" },
  authSignUpTitle: { ru: "Регистрация в Relesta AI", en: "Create a Relesta AI account" },
  password: { ru: "Пароль", en: "Password" },
  signIn: { ru: "Войти", en: "Sign in" },
  createAccount: { ru: "Создать аккаунт", en: "Create account" },
  noAccount: { ru: "Нет аккаунта? Зарегистрироваться", en: "No account? Sign up" },
  hasAccount: { ru: "Уже есть аккаунт? Войти", en: "Already have an account? Sign in" },
  checkEmail: { ru: "Проверьте почту — мы отправили ссылку для подтверждения.", en: "Check your email — we sent a confirmation link." },
  authFailed: { ru: "Ошибка входа", en: "Sign-in failed" },
  socialFailed: { ru: "Не удалось войти", en: "Couldn't sign in" },
} as const;

export type DictKey = keyof typeof dict;

const Ctx = createContext<{ locale: Locale; setLocale: (l: Locale) => void; t: (k: DictKey) => string }>({
  locale: "ru",
  setLocale: () => {},
  t: (k) => dict[k].ru,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ru");
  useEffect(() => {
    const saved = window.localStorage.getItem("relesta-ui-locale");
    if (saved === "ru" || saved === "en") setLocaleState(saved);
  }, []);
  const setLocale = (l: Locale) => {
    setLocaleState(l);
    window.localStorage.setItem("relesta-ui-locale", l);
  };
  return <Ctx.Provider value={{ locale, setLocale, t: (k) => dict[k][locale] }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
