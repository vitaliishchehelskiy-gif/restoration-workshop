import { PLAYGAMA } from './platform';

/** The few words that appear in the game. English is the default, as YouTube requires. */
const EN = {
  title: 'Restoration Workshop',
  ad: PLAYGAMA ? 'WATCH AD' : 'AD',
  next: 'Next',
  /** What a rewarded ad gives, by its reward id. */
  rewards: {
    double_coins: 'Coins ×2', gold_box: 'Golden parcel', turbo_brush: 'Fast brush', secret_slot: 'Gift: 4 pads', double_offline: 'Coins ×2', power_tool: 'Power tool',
    master_help: 'Skip stage', daily_gift: 'Present', open_level: 'Next story',
  },
  lid: 'MEND THE THING ✦ MEND THE MEMORY ✦ ',
  dial: 'look inside…',
  loading: 'Loading…',
  theEnd: ['All stories are restored!', 'You have finished the whole collection.', 'Thank you for playing!', 'Customers still bring their orders.'],
  stage: 'Stage',
  settings: 'Settings',
  sound: 'Sound',
  toolSound: 'Tool sounds',
  chimes: 'Chimes and tunes',
  music: 'Music',
  vibration: 'Vibration',
  hints: 'Hints',
  effects: 'Dust and sparks',
  lefty: 'Left hand',
  leave: 'To the workshop',
  resume: 'Continue',
  pages: { main: 'Workshop', board: 'Orders', decor: 'Decorations', tools: 'Tools', daily: 'Presents' },
  names: {
    watch: 'Pocket watch', box: 'Music box', lantern: 'Lantern', secret: 'Secret of the watch', bear: 'Teddy bear', radio: 'Radio', teapot: 'Teapot', vase: 'Vase',
    gramophone: 'Gramophone', camera: 'Camera', horse: 'Rocking horse', globe: 'Globe', robot: 'Robot', violin: 'Violin', telescope: 'Telescope', train: 'Steam engine',
    crown: 'Crown', typewriter: 'Typewriter', cuckoo: 'Cuckoo clock', umbrella: 'Umbrella', telephone: 'Telephone', stained: 'Stained glass', accordion: 'Accordion',
    samovar: 'Samovar', ship: 'Ship', scales: 'Scales', safe: 'Safe', carousel: 'Carousel', order: 'Trinket',
  },
  letter: ['They live again —', 'it means you know', 'how to listen.', 'The workshop', 'is yours now.'],
};

const RU: typeof EN = {
  // On Playgama the title is the same in every language, as in the catalog.
  title: PLAYGAMA ? 'Restoration Workshop' : 'Вторая жизнь',
  ad: PLAYGAMA ? 'За рекламу' : 'Реклама',
  next: 'Дальше',
  rewards: {
    double_coins: 'Монеты ×2', gold_box: 'Золотая вещь', turbo_brush: 'Быстрая щётка', secret_slot: 'Дар: 4 коврика', double_offline: 'Монеты ×2', power_tool: 'Инструмент',
    master_help: 'Пройти этап', daily_gift: 'Подарок', open_level: 'Новая история',
  },
  lid: 'КТО ЧИНИТ ВЕЩИ ✦ ТОТ ЧИНИТ ПАМЯТЬ ✦ ',
  dial: 'загляни внутрь…',
  loading: 'Загрузка…',
  theEnd: ['Все истории восстановлены!', 'Коллекция собрана полностью.', 'Спасибо за игру!', 'Клиенты по-прежнему приносят заказы.'],
  stage: 'Этап',
  settings: 'Настройки',
  sound: 'Звук',
  toolSound: 'Звук инструментов',
  chimes: 'Звон и мелодии',
  music: 'Музыка',
  vibration: 'Вибрация',
  hints: 'Подсказки',
  effects: 'Пыль и искры',
  lefty: 'Для левши',
  leave: 'В мастерскую',
  resume: 'Продолжить',
  pages: { main: 'Мастерская', board: 'Заказы', decor: 'Украшения', tools: 'Инструменты', daily: 'Подарки' },
  names: {
    watch: 'Карманные часы', box: 'Музыкальная шкатулка', lantern: 'Фонарь', secret: 'Тайна часов', bear: 'Мишка', radio: 'Радио', teapot: 'Чайник', vase: 'Ваза',
    gramophone: 'Граммофон', camera: 'Фотоаппарат', horse: 'Лошадка-качалка', globe: 'Глобус', robot: 'Робот', violin: 'Скрипка', telescope: 'Телескоп', train: 'Паровоз',
    crown: 'Корона', typewriter: 'Печатная машинка', cuckoo: 'Часы с кукушкой', umbrella: 'Зонт', telephone: 'Телефон', stained: 'Витраж', accordion: 'Аккордеон',
    samovar: 'Самовар', ship: 'Корабль', scales: 'Весы', safe: 'Сейф', carousel: 'Карусель', order: 'Безделушка',
  },
  letter: ['Вещи снова живы —', 'значит, ты умеешь', 'слушать.', 'Мастерская теперь', 'твоя.'],
};

/** Words in the current language; call setLanguage() before anything is drawn. */
export const words = { ...EN };

/** @param tag BCP-47 language tag */
export function setLanguage(tag: string) {
  const russian = /^ru\b/i.test(tag);
  Object.assign(words, russian ? RU : EN);
  document.documentElement.lang = russian ? 'ru' : 'en';
  document.title = words.title;
}
