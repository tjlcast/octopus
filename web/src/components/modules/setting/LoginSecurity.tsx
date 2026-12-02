'use client';

import { ShieldAlert, ShieldCheck, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useLoginAttemptStats } from '@/api/endpoints/user';

export function SettingLoginSecurity() {
    const t = useTranslations('setting');
    const { data, isLoading, refetch, isRefetching } = useLoginAttemptStats();
    const locked = data?.locked ?? false;

    return (
        <div className="rounded-3xl border border-border bg-card p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-card-foreground flex items-center gap-2">
                    <ShieldAlert className="h-5 w-5" />
                    {t('account.loginSecurity.title')}
                </h2>
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="rounded-xl"
                    onClick={() => refetch()}
                    disabled={isRefetching}
                    aria-label={t('account.loginSecurity.refresh')}
                >
                    <RefreshCw className={`size-4 ${isRefetching ? 'animate-spin' : ''}`} />
                </Button>
            </div>

            {isLoading ? (
                <p className="text-sm text-muted-foreground">{t('account.loginSecurity.loading')}</p>
            ) : (
                <>
                    <div className={`rounded-2xl border p-4 ${locked ? 'border-destructive/40 bg-destructive/10' : 'border-primary/30 bg-primary/5'}`}>
                        <div className="flex items-center gap-2 text-sm font-medium">
                            {locked ? <ShieldAlert className="size-4 text-destructive" /> : <ShieldCheck className="size-4 text-primary" />}
                            <span>{locked ? t('account.loginSecurity.locked') : t('account.loginSecurity.protected')}</span>
                        </div>
                        <p className="mt-2 text-2xl font-bold tabular-nums text-card-foreground">
                            {data?.failed_attempts ?? 0} / {data?.max_failures ?? 6}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">{t('account.loginSecurity.failedAttempts')}</p>
                    </div>
                    <div className="space-y-1 text-sm text-muted-foreground">
                        <p>{t('account.loginSecurity.username', { username: data?.username ?? '-' })}</p>
                        <p>{t('account.loginSecurity.memoryOnly')}</p>
                    </div>
                </>
            )}
        </div>
    );
}
