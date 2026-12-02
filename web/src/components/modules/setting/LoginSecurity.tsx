'use client';

import { ShieldAlert, ShieldCheck, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useLoginAttemptStats } from '@/api/endpoints/user';

export function SettingLoginSecurity() {
    const t = useTranslations('setting');
    const { data, isLoading, refetch, isRefetching } = useLoginAttemptStats();
    const stats = data ?? [];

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
            ) : stats.length === 0 ? (
                <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm text-muted-foreground">
                    {t('account.loginSecurity.noRecords')}
                </div>
            ) : (
                <>
                    <p className="text-sm text-muted-foreground">{t('account.loginSecurity.records')}</p>
                    <div className="space-y-3">
                        {stats.map((stat) => (
                            <div key={stat.username} className={`rounded-2xl border p-4 ${stat.locked ? 'border-destructive/40 bg-destructive/10' : 'border-primary/30 bg-primary/5'}`}>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="min-w-0 truncate font-medium text-card-foreground">{stat.username}</span>
                                    <span className={`shrink-0 flex items-center gap-1 text-sm font-medium ${stat.locked ? 'text-destructive' : 'text-primary'}`}>
                                        {stat.locked ? <ShieldAlert className="size-4" /> : <ShieldCheck className="size-4" />}
                                        {stat.locked ? t('account.loginSecurity.locked') : t('account.loginSecurity.protected')}
                                    </span>
                                </div>
                                <p className="mt-3 text-2xl font-bold tabular-nums text-card-foreground">
                                    {stat.failed_attempts} / {stat.max_failures}
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">{t('account.loginSecurity.failedAttempts')}</p>
                            </div>
                        ))}
                    </div>
                    <p className="text-sm text-muted-foreground">{t('account.loginSecurity.memoryOnly')}</p>
                </>
            )}
        </div>
    );
}
