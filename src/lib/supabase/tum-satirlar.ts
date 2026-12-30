const SAYFA_BOYU = 1000; // Supabase tek istekte en çok 1000 satır döndürür.

type Sayfa = PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;

/** Sorguyu sayfa sayfa sonuna kadar okur; sorgu sıralı olmalı. */
export async function tumSatirlar<T>(sayfaGetir: (ilk: number, son: number) => Sayfa): Promise<{ kayitlar: T[]; hata: string | null }> {
  const kayitlar: T[] = [];
  for (let i = 0; ; i += SAYFA_BOYU) {
    const { data, error } = await sayfaGetir(i, i + SAYFA_BOYU - 1);
    if (error) return { kayitlar, hata: error.message };
    kayitlar.push(...((data ?? []) as T[]));
    if ((data ?? []).length < SAYFA_BOYU) return { kayitlar, hata: null };
  }
}
