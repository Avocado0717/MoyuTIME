import handler from '../../server/functions/locale.mjs';

export default function netlifyLocale(request, context) {
  return handler(request, {
    clientCountry: context?.geo?.country?.code,
  });
}
