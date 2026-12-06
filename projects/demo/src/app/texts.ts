/**
 * The demo's own texts, in a plain object to keep the demo free of any translation library.
 * In your application, use ngx-translate or Transloco (see the README recipes).
 */
export type Lang = 'en' | 'fr' | 'ar';

export const TEXTS = {
  title: { en: 'ngx-bidi-kit demo', fr: 'Démo ngx-bidi-kit', ar: 'عرض ngx-bidi-kit' },
  intro: {
    en: 'Switch language: the page changes direction instantly, without reloading.',
    fr: 'Changez de langue : la page change de sens immédiatement, sans rechargement.',
    ar: 'غيّر اللغة: يتغير اتجاه الصفحة فورا، دون إعادة تحميل.',
  },
  language: { en: 'Language', fr: 'Langue', ar: 'اللغة' },
  current: { en: 'Current direction:', fr: 'Sens actuel :', ar: 'الاتجاه الحالي:' },
  formatsTitle: { en: 'Numbers, amounts and dates', fr: 'Nombres, montants et dates', ar: 'الأرقام والمبالغ والتواريخ' },
  formatsNote: {
    en: 'Arabic is configured with Latin digits (0-9) and the Gregorian calendar.',
    fr: 'L’arabe est configuré avec les chiffres latins (0-9) et le calendrier grégorien.',
    ar: 'العربية مضبوطة على الأرقام اللاتينية (0-9) والتقويم الميلادي.',
  },
  number: { en: 'Number', fr: 'Nombre', ar: 'عدد' },
  amount: { en: 'Amount', fr: 'Montant', ar: 'مبلغ' },
  percent: { en: 'Percentage', fr: 'Pourcentage', ar: 'نسبة مئوية' },
  date: { en: 'Date', fr: 'Date', ar: 'تاريخ' },
  dateTime: { en: 'Date and time', fr: 'Date et heure', ar: 'التاريخ والوقت' },
  longDate: { en: 'Long date', fr: 'Date longue', ar: 'تاريخ مفصل' },
  unknownCurrency: { en: 'Amount, unknown currency', fr: 'Montant, devise inconnue', ar: 'مبلغ بعملة غير معروفة' },
  flipTitle: { en: 'Values that turn around in right-to-left pages', fr: 'Valeurs qui se retournent en page de droite à gauche', ar: 'قيم تنقلب في الصفحات من اليمين إلى اليسار' },
  flipNote: {
    en: 'Switch to Arabic and compare the two columns.',
    fr: 'Passez en arabe et comparez les deux colonnes.',
    ar: 'قارن بين العمودين.',
  },
  without: { en: 'Without the kit', fr: 'Sans le kit', ar: 'بدون الأداة' },
  withKit: { en: 'With [bkLtr]', fr: 'Avec [bkLtr]', ar: 'مع [bkLtr]' },
  lastLogin: { en: 'Last login', fr: 'Dernière connexion', ar: 'آخر دخول' },
  progress: { en: 'Progress', fr: 'Avancement', ar: 'التقدم' },
  phone: { en: 'Phone', fr: 'Téléphone', ar: 'الهاتف' },
  reference: { en: 'Reference', fr: 'Référence', ar: 'المرجع' },
  address: { en: 'IP address', fr: 'Adresse IP', ar: 'عنوان IP' },
  userTitle: { en: 'Text typed by users', fr: 'Texte saisi par les utilisateurs', ar: 'نص يكتبه المستخدمون' },
  userNote: {
    en: 'Each name keeps its own direction; the punctuation around it stays in place.',
    fr: 'Chaque nom garde son propre sens ; la ponctuation autour reste en place.',
    ar: 'يحافظ كل اسم على اتجاهه؛ وتبقى علامات الترقيم حوله في مكانها.',
  },
  customer: { en: 'Customer:', fr: 'Client :', ar: 'الزبون:' },
  menuTitle: { en: 'Menus and overlays', fr: 'Menus et fenêtres flottantes', ar: 'القوائم والنوافذ العائمة' },
  menuNote: {
    en: 'The menu opens towards the end of the line, on the right side in Arabic too.',
    fr: 'Le menu s’ouvre vers la fin de la ligne, du bon côté aussi en arabe.',
    ar: 'تنفتح القائمة نحو نهاية السطر، في الجهة الصحيحة بالعربية أيضا.',
  },
  actions: { en: 'Actions', fr: 'Actions', ar: 'إجراءات' },
  edit: { en: 'Edit', fr: 'Modifier', ar: 'تعديل' },
  duplicate: { en: 'Duplicate', fr: 'Dupliquer', ar: 'نسخ' },
  remove: { en: 'Delete', fr: 'Supprimer', ar: 'حذف' },
  checkersTitle: { en: 'Checkers for your project', fr: 'Vérificateurs pour votre projet', ar: 'أدوات فحص لمشروعك' },
  checkersNote: {
    en: 'Run them in your build or CI: they fail when a translation is missing or a style breaks right-to-left.',
    fr: 'Lancez-les dans votre build ou votre CI : ils échouent si une traduction manque ou si un style casse le sens de droite à gauche.',
    ar: 'شغّلها في عملية البناء أو التكامل المستمر: تفشل إذا نقصت ترجمة أو أفسد نمطٌ الاتجاهَ من اليمين إلى اليسار.',
  },
} satisfies Record<string, Record<Lang, string>>;

export type TextKey = keyof typeof TEXTS;
