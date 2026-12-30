import { createClient } from '@supabase/supabase-js';

// Só a chave publicável: o acesso aos dados é protegido por RLS. Nunca colocar a service_role aqui.
export const supabase = createClient(
  'https://yjadgcsbyjsjkebyzmtl.supabase.co',
  'sb_publishable_YqgUORN7oXxYUXqqIM0KDg_ra_aEeU1',
  { auth: { storageKey: 'fin-auth' } },
);
