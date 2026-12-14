'use client';

import { useMemo, useState, useEffect } from 'react';
import { Clock, Cpu, Zap, AlertCircle, ArrowDownToLine, ArrowUpFromLine, DollarSign, ArrowRight, ArrowDown, Send, MessageSquare, Loader2, RotateCw, ChevronDown, ChevronUp, Pin, Download, Network, Text, Bug } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { motion, AnimatePresence } from 'motion/react';
import JsonView from '@uiw/react-json-view';
import { githubDarkTheme } from '@uiw/react-json-view/githubDark';
import { githubLightTheme } from '@uiw/react-json-view/githubLight';
import { useTheme } from 'next-themes';
import { replayLog, type RelayLog, type ChannelAttempt } from '@/api/endpoints/log';
import { getModelIcon } from '@/lib/model-icons';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { CopyIconButton } from '@/components/common/CopyButton';
import {
    MorphingDialog,
    MorphingDialogTrigger,
    MorphingDialogContainer,
    MorphingDialogContent,
    MorphingDialogClose,
    MorphingDialogTitle,
    MorphingDialogDescription,
    useMorphingDialog,
} from '@/components/ui/morphing-dialog';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/animate-ui/components/animate/tooltip';
import JSZip from 'jszip';
import { toast } from '@/components/common/Toast';

function formatTime(timestamp: number): string {
    const date = new Date(timestamp * 1000);
    return date.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
}

function formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
}

function formatTextForClipboard(value: unknown): string {
    if (typeof value === 'string') {
        try {
            return JSON.stringify(JSON.parse(value), null, 2);
        } catch {
            return value;
        }
    }

    return JSON.stringify(value, null, 2) ?? '';
}

function formatJsonForClipboard(value: unknown): string {
    return JSON.stringify(value, null, 2) ?? '';
}

interface RetryBadgeWithTooltipProps {
    channelName: string;
    brandColor: string;
    attempts: ChannelAttempt[];
}

function RetryBadgeWithTooltip({ channelName, brandColor, attempts }: RetryBadgeWithTooltipProps) {
    const t = useTranslations('log.card');

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Badge
                    variant="secondary"
                    className="shrink-0 text-xs px-1.5 py-0 cursor-help"
                    style={{ backgroundColor: `${brandColor}15`, color: brandColor }}
                >
                    <RotateCw className="size-3 mr-1 opacity-80" />
                    {channelName}
                </Badge>
            </TooltipTrigger>
            <TooltipContent className="border bg-card p-2 min-w-[280px] shadow-sm rounded-3xl flex flex-col gap-1">
                {attempts.map((attempt, idx) => (
                    <div key={idx} className="flex flex-col w-full">
                        <div className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/50 transition-colors">
                            <Badge
                                className={cn(
                                    "h-5 shrink-0 px-1.5 text-[10px] font-bold uppercase shadow-none border-0",
                                    attempt.status === 'success'
                                        ? "bg-primary/15 text-primary"
                                        : "bg-destructive/15 text-destructive"
                                )}
                            >
                                {attempt.status === 'success' ? t('success') : t('failed')}
                            </Badge>
                            <div className="flex min-w-0 flex-col flex-1">
                                <span className="truncate text-xs font-semibold text-foreground">
                                    {attempt.channel_name}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                    {attempt.model_name} • {formatDuration(attempt.duration)}
                                </span>
                            </div>
                        </div>
                        {
                            idx < attempts.length - 1 && (
                                <div className="flex justify-center py-0.5">
                                    <ArrowDown className="size-3 text-muted-foreground/30" />
                                </div>
                            )
                        }
                    </div>
                ))}
            </TooltipContent>
        </Tooltip >
    );
}

function DeferredJsonContent({ content, fallbackText }: { content: string | undefined; fallbackText: string }) {
    const { resolvedTheme } = useTheme();
    const t = useTranslations('log.card');
    const { isOpen } = useMorphingDialog();
    const [shouldRender, setShouldRender] = useState(false);

    const parsed = useMemo(() => {
        if (!content) return { isJson: false, data: null };
        try {
            return { isJson: true, data: JSON.parse(content) };
        } catch {
            return { isJson: false, data: content };
        }
    }, [content]);

    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => setShouldRender(true), 300);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    if (!isOpen) {
        if (shouldRender) setShouldRender(false);
        return null;
    }

    if (!content) {
        return (
            <pre className="p-4 text-xs text-muted-foreground whitespace-pre-wrap wrap-break-word leading-relaxed">
                {fallbackText}
            </pre>
        );
    }

    return (
        <AnimatePresence mode="wait">
            {!shouldRender ? (
                <motion.div
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="p-4 flex items-center justify-center h-full"
                >
                    <Loader2 className="h-5 w-5 text-muted-foreground animate-spin" />
                </motion.div>
            ) : parsed.isJson ? (
                <motion.div
                    key="json"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="p-4"
                >
                    <JsonView
                        value={parsed.data as object}
                        style={{
                            ...(resolvedTheme === 'dark' ? githubDarkTheme : githubLightTheme),
                            fontSize: '12px',
                            fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
                            backgroundColor: 'transparent',
                        }}
                        displayDataTypes={false}
                        displayObjectSize={false}
                        collapsed={false}
                    >
                        <JsonView.Copied
                            render={(_, { value }) => (
                                <span className="inline-flex items-center gap-1 ml-1">
                                    <CopyIconButton
                                        text={formatJsonForClipboard(value)}
                                        className="p-0.5 text-muted-foreground hover:text-foreground transition-colors"
                                        copyIconClassName="size-3"
                                        checkIconClassName="size-3"
                                        ariaLabel={t('copyJson')}
                                        title={t('copyJson')}
                                    />
                                    <CopyIconButton
                                        text={formatTextForClipboard(value)}
                                        className="p-0.5 text-muted-foreground hover:text-foreground transition-colors"
                                        copyIconClassName="size-3"
                                        checkIconClassName="size-3"
                                        copyIcon={Text}
                                        ariaLabel={t('copyFormattedText')}
                                        title={t('copyFormattedText')}
                                    />
                                </span>
                            )}
                        />
                    </JsonView>
                </motion.div>
            ) : (
                <motion.pre
                    key="text"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="p-4 text-xs text-muted-foreground whitespace-pre-wrap wrap-break-word font-mono leading-relaxed"
                >
                    {content}
                </motion.pre>
            )}
        </AnimatePresence>
    );
}

interface MessageItem {
    role?: string;
    author?: string;
    from?: string;
    content?: unknown;
    message?: string;
    text?: string;
    body?: string;
}

/**
 * 从请求/响应内容中提取 messages 数组
 */
function extractMessages(content: string | undefined): MessageItem[] {
    if (!content) return [];
    
    try {
        const parsed = JSON.parse(content);
        
        // 直接查找 messages 字段
        if (Array.isArray(parsed.messages)) {
            return parsed.messages as MessageItem[];
        }
        
        // 查找 input.messages
        if (parsed.input && Array.isArray(parsed.input.messages)) {
            return parsed.input.messages as MessageItem[];
        }
        
        // 处理 OpenAI Chat Completion 格式：choices[{ message: { role, content } }]
        if (Array.isArray(parsed.choices) && parsed.choices.length > 0) {
            const choices = parsed.choices as Array<{
                message?: { role?: string; content?: string | null };
                delta?: { role?: string; content?: string | null };
            }>;
            
            const messages: MessageItem[] = [];
            for (const choice of choices) {
                // 优先使用 message 字段（完整响应）
                if (choice.message) {
                    messages.push({
                        role: choice.message.role || 'assistant',
                        content: choice.message.content ?? ''
                    });
                }
                // 或者使用 delta 字段（流式响应）
                else if (choice.delta) {
                    messages.push({
                        role: choice.delta.role || 'assistant',
                        content: choice.delta.content ?? ''
                    });
                }
            }
            if (messages.length > 0) {
                return messages;
            }
        }
        
        // 递归搜索第一个看起来像 messages 的列表
        function findMessages(obj: unknown): MessageItem[] | null {
            if (Array.isArray(obj) && obj.length > 0) {
                const hasRoleContent = obj.some(
                    (item) => item && typeof item === 'object' && 
                    ('role' in item || 'content' in item || 'author' in item)
                );
                if (hasRoleContent) return obj as MessageItem[];
                
                for (const item of obj) {
                    const found = findMessages(item);
                    if (found) return found;
                }
            } else if (obj && typeof obj === 'object') {
                for (const key of Object.keys(obj)) {
                    const found = findMessages((obj as Record<string, unknown>)[key]);
                    if (found) return found;
                }
            }
            return null;
        }
        
        const found = findMessages(parsed);
        return found || [];
    } catch {
        return [];
    }
}

/**
 * 清理角色名称中的不安全字符
 */
function sanitizeRole(role: string): string {
    if (!role || typeof role !== 'string') return 'unknown';
    const sanitized = role.replace(/[^0-9A-Za-z.-]+/g, '_');
    return sanitized.substring(0, 64);
}

/**
 * 提取消息的 content 字段
 */
function extractContent(message: MessageItem): string {
    if (!message || typeof message !== 'object') return '';
    
    if ('content' in message) {
        const content = message.content;
        if (typeof content === 'string') return content;
        
        if (typeof content === 'object' && content !== null) {
            // 尝试常见字段
            if ('text' in content && typeof content.text === 'string') {
                return content.text;
            }
            if ('parts' in content && Array.isArray(content.parts)) {
                return content.parts.map((p: unknown) => String(p)).join('\n');
            }
            // 回退到 JSON 序列化
            try {
                return JSON.stringify(content, null, 2);
            } catch {
                return String(content);
            }
        }
    }
    
    // 备选字段
    for (const key of ['message', 'text', 'body']) {
        if (key in message && typeof message[key as keyof MessageItem] === 'string') {
            return message[key as keyof MessageItem] as string;
        }
    }
    
    return '';
}

/**
 * 下载请求和响应消息为多个 markdown 文件
 */
async function downloadMessagesAsFiles(log: RelayLog) {
    const zip = new JSZip();
    
    // 提取请求消息
    const requestMessages = extractMessages(log.request_content);
    // 提取响应消息
    const responseMessages = extractMessages(log.response_content);
    
    let fileCount = 0;
    
    // 处理请求消息
    requestMessages.forEach((msg, idx) => {
        const role = msg.role || msg.author || msg.from || 'unknown';
        const roleSafe = sanitizeRole(role);
        const filename = `${idx + 1}_${roleSafe}.md`;
        
        let content = extractContent(msg);
        if (!content) {
            try {
                content = JSON.stringify(msg, null, 2);
            } catch {
                content = String(msg);
            }
        }
        
        zip.file(`request_${filename}`, content);
        fileCount++;
    });
    
    // 处理响应消息
    responseMessages.forEach((msg, idx) => {
        const role = msg.role || msg.author || msg.from || 'unknown';
        const roleSafe = sanitizeRole(role);
        const filename = `${idx + 1}_${roleSafe}.md`;
        
        let content = extractContent(msg);
        if (!content) {
            try {
                content = JSON.stringify(msg, null, 2);
            } catch {
                content = String(msg);
            }
        }
        
        zip.file(`response_${filename}`, content);
        fileCount++;
    });
    
    // 如果没有找到 messages，则使用原始内容
    if (fileCount === 0) {
        zip.file('request.md', log.request_content || '(无请求内容)');
        zip.file('response.md', log.response_content || '(无响应内容)');
        fileCount = 2;
    }
    
    // 生成并下载 ZIP 文件
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `log_${log.id}_messages.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export function LogCard({ log }: { log: RelayLog }) {
    const t = useTranslations('log.card');
    const { Avatar: ModelAvatar, color: brandColor } = useMemo(
        () => getModelIcon(log.actual_model_name),
        [log.actual_model_name]
    );

    const hasError = !!log.error;
    const hasMultipleAttempts = log.attempts && log.attempts.length > 1;
    const [isDiagnosticExpanded, setIsDiagnosticExpanded] = useState(false);
    const [isPromptDebugging, setIsPromptDebugging] = useState(false);
    const [isViewingUpstream, setIsViewingUpstream] = useState(false);
    const [debugBody, setDebugBody] = useState('');
    const [debugResponse, setDebugResponse] = useState('');
    const [isReplaying, setIsReplaying] = useState(false);

    const openPromptDebug = () => {
        setIsViewingUpstream(false);
        try {
            setDebugBody(JSON.stringify(JSON.parse(log.request_content), null, 2));
        } catch {
            setDebugBody(log.request_content || '');
        }
        setDebugResponse('');
        setIsPromptDebugging(true);
    };

    const replayPrompt = async () => {
        let body: unknown;
        try {
            body = JSON.parse(debugBody);
        } catch {
            toast.error('请求 body 不是有效 JSON');
            return;
        }
        setIsReplaying(true);
        try {
            const result = await replayLog(log.id, body);
            setDebugResponse(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
            toast.success('请求已重新发送');
        } catch (error) {
            const message = error && typeof error === 'object' && 'message' in error
                ? String(error.message)
                : '重发失败';
            setDebugResponse(message);
            toast.error('重发失败', { description: message });
        } finally {
            setIsReplaying(false);
        }
    };

    return (
        <TooltipProvider>
            <MorphingDialog>
                <MorphingDialogTrigger
                    className={cn(
                        "rounded-3xl border bg-card w-full text-left",
                        hasError ? "border-destructive/40" : "border-border",
                    )}
                >
                    <div className={cn("p-4 grid grid-cols-[auto_1fr] gap-4", hasError ? "items-start" : "items-center")}>
                        <ModelAvatar size={40} />
                        <div className="min-w-0 flex flex-col gap-3">
                            <div className="flex items-center gap-2 min-w-0 text-sm">
                                <span className="font-semibold text-card-foreground truncate" title={log.request_model_name}>
                                    {log.request_model_name}
                                </span>
                                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground/50" />
                                {hasMultipleAttempts ? (
                                    <RetryBadgeWithTooltip
                                        channelName={log.channel_name}
                                        brandColor={brandColor}
                                        attempts={log.attempts!}
                                    />
                                ) : (
                                    <Badge
                                        variant="secondary"
                                        className="shrink-0 text-xs px-1.5 py-0"
                                        style={{ backgroundColor: `${brandColor}15`, color: brandColor }}
                                    >
                                        {log.channel_name}
                                    </Badge>
                                )}
                                <span className="text-muted-foreground truncate" title={log.actual_model_name}>
                                    {log.actual_model_name}
                                </span>
                                {log.attempts?.some(a => a.sticky) && (
                                    <Pin className="size-3.5 shrink-0 text-amber-500" />
                                )}
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-7 gap-x-4 gap-y-2 text-xs tabular-nums text-muted-foreground">
                                <div className="flex items-center gap-1.5">
                                    <Clock className="size-3.5 shrink-0" style={{ color: brandColor }} />
                                    <span>{formatTime(log.time)}</span>
                                </div>
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <Network className="size-3.5 shrink-0 text-cyan-500" />
                                    <span className="truncate" title={log.client_ip || '-'}>
                                        IP {log.client_ip || '-'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Zap className="size-3.5 shrink-0 text-amber-500" />
                                    <span>{t('firstToken')} {formatDuration(log.ftut)}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Cpu className="size-3.5 shrink-0 text-blue-500" />
                                    <span>{t('totalTime')} {formatDuration(log.use_time)}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <ArrowDownToLine className="size-3.5 shrink-0 text-green-500" />
                                    <span>{t('input')} {log.input_tokens.toLocaleString()}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <ArrowUpFromLine className="size-3.5 shrink-0 text-purple-500" />
                                    <span>{t('output')} {log.output_tokens.toLocaleString()}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <DollarSign className="size-3.5 shrink-0 text-emerald-500" />
                                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                        {t('cost')} {Number(log.cost).toFixed(6)}
                                    </span>
                                </div>
                            </div>
                            {hasError && (
                                <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 overflow-hidden">
                                    <p className="text-xs text-destructive line-clamp-2">{log.error}</p>
                                </div>
                            )}
                        </div>
                    </div>
                </MorphingDialogTrigger>

                <MorphingDialogContainer>
                    <MorphingDialogContent className="relative w-[calc(100vw-2rem)] md:w-[80vw] bg-card text-card-foreground px-6 py-4 rounded-3xl h-[calc(100vh-2rem)] flex flex-col overflow-hidden">
                        <MorphingDialogClose className="top-4 right-5 text-muted-foreground hover:text-foreground transition-colors" />
                        <MorphingDialogTitle className="flex flex-wrap items-center gap-2 mb-3 pr-8 text-sm">
                            <ModelAvatar size={28} />
                            <span className="font-semibold text-card-foreground">{log.request_model_name}</span>
                            <ArrowRight className="size-3.5 text-muted-foreground/50" />
                            {hasMultipleAttempts ? (
                                <RetryBadgeWithTooltip
                                    channelName={log.channel_name}
                                    brandColor={brandColor}
                                    attempts={log.attempts!}
                                />
                            ) : (
                                <Badge
                                    variant="secondary"
                                    className="text-xs px-1.5 py-0"
                                    style={{ backgroundColor: `${brandColor}15`, color: brandColor }}
                                >
                                    {log.channel_name}
                                </Badge>
                            )}
                            <span className="text-muted-foreground">{log.actual_model_name}</span>
                            {log.attempts?.some(a => a.sticky) && (
                                <Pin className="size-3.5 shrink-0 text-amber-500" />
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    setIsPromptDebugging(false);
                                    setIsViewingUpstream(value => !value);
                                }}
                                aria-pressed={isViewingUpstream}
                                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                            >
                                <Send className="size-3.5" />
                                {isViewingUpstream ? t('backToLog') : t('viewUpstreamRequest')}
                            </button>
                            <button
                                type="button"
                                onClick={openPromptDebug}
                                disabled={!log.request_content}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <Bug className="size-3.5" />
                                Prompt Debug
                            </button>
                        </MorphingDialogTitle>

                        <MorphingDialogDescription className="flex-1 min-h-0">
                            {isViewingUpstream ? (
                                <div className="h-full min-h-0 overflow-auto space-y-4">
                                    <p className="text-xs text-muted-foreground">{t('upstreamRequestHint')}</p>
                                    {!log.attempts?.some(attempt => attempt.upstream_request) && (
                                        <p className="rounded-xl border p-4 text-sm text-muted-foreground">{t('noUpstreamRequest')}</p>
                                    )}
                                    {log.attempts?.map((attempt, index) => {
                                        const request = attempt.upstream_request;
                                        if (!request) return null;
                                        return (
                                            <div key={index} className="rounded-2xl border bg-muted/30 overflow-hidden">
                                                <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3 text-sm">
                                                    <Badge variant="secondary">#{attempt.attempt_num}</Badge>
                                                    <span>{attempt.channel_name} · {attempt.model_name}</span>
                                                    <span className="text-xs text-muted-foreground">{attempt.status === 'success' ? t('success') : t('failed')}</span>
                                                    <CopyIconButton text={formatJsonForClipboard(request)} className="ml-auto p-1" copyIconClassName="size-4" checkIconClassName="size-4" ariaLabel={t('copyJson')} />
                                                </div>
                                                <p className="px-4 py-3 font-mono text-xs break-all">{request.method} {request.url}</p>
                                                <details className="border-y">
                                                    <summary className="cursor-pointer px-4 py-2 text-sm">{t('upstreamHeaders')}</summary>
                                                    <DeferredJsonContent content={JSON.stringify(request.headers)} fallbackText="{}" />
                                                </details>
                                                <div className="px-4 pt-3 text-sm font-medium">{t('upstreamBody')}</div>
                                                <DeferredJsonContent content={request.body} fallbackText={t('noRequestContent')} />
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : isPromptDebugging ? (
                                <div className="flex h-full min-h-0 flex-col gap-4">
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <span>{log.request_path || '/v1/chat/completions'}</span>
                                        <span>·</span>
                                        <span>{t('requestContent')}</span>
                                        <button type="button" className="ml-auto text-primary hover:underline" onClick={() => setIsPromptDebugging(false)}>返回日志</button>
                                    </div>
                                    <textarea
                                        value={debugBody}
                                        onChange={(event) => setDebugBody(event.target.value)}
                                        spellCheck={false}
                                        className="min-h-0 flex-1 resize-none rounded-2xl border bg-muted/30 p-4 font-mono text-xs leading-relaxed outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                        aria-label="Prompt Debug request body"
                                    />
                                    <div className="flex items-center gap-2">
                                        <button type="button" onClick={replayPrompt} disabled={isReplaying} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                                            {isReplaying ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                                            {isReplaying ? '发送中…' : '重新发送'}
                                        </button>
                                        <span className="text-xs text-muted-foreground">将使用原请求的安全头和 API Key 上下文。</span>
                                    </div>
                                    {debugResponse && (
                                        <pre className="max-h-[35%] overflow-auto rounded-2xl border bg-muted/30 p-4 text-xs leading-relaxed whitespace-pre-wrap wrap-break-word">{debugResponse}</pre>
                                    )}
                                </div>
                            ) : (
                            <div className="flex flex-col min-h-0 h-full gap-4">
                                {(hasError || hasMultipleAttempts) && (
                                    <div className={cn(
                                        "flex-initial min-h-0 flex flex-col rounded-2xl border overflow-hidden max-h-[40%]",
                                        hasError
                                            ? "bg-destructive/5 border-destructive/20"
                                            : "bg-secondary/30 border-border/50"
                                    )}>
                                        <div
                                            className={cn(
                                                "flex items-center gap-2 px-3 py-2.5 shrink-0 cursor-pointer select-none hover:bg-muted/50 transition-colors",
                                                hasError && "hover:bg-destructive/10"
                                            )}
                                            onClick={() => setIsDiagnosticExpanded(!isDiagnosticExpanded)}
                                        >
                                            {hasError ? (
                                                <AlertCircle className="size-4 text-destructive" />
                                            ) : (
                                                <RotateCw className="size-4 text-muted-foreground" />
                                            )}
                                            <span className={cn(
                                                "text-sm font-medium",
                                                hasError ? "text-destructive" : "text-secondary-foreground"
                                            )}>
                                                {hasError ? t('errorInfo') : t('retryDetails')}
                                            </span>
                                            <div className="ml-auto flex items-center gap-2">
                                                {hasMultipleAttempts && (
                                                    <Badge
                                                        variant="outline"
                                                        className={cn(
                                                            "text-xs border-0",
                                                            hasError
                                                                ? "bg-destructive/10 text-destructive"
                                                                : "bg-secondary text-secondary-foreground"
                                                        )}
                                                    >
                                                        {log.total_attempts || log.attempts!.length} {t('attempts')}
                                                    </Badge>
                                                )}
                                                {isDiagnosticExpanded ? (
                                                    <ChevronUp className="size-4 text-muted-foreground" />
                                                ) : (
                                                    <ChevronDown className="size-4 text-muted-foreground" />
                                                )}
                                            </div>
                                        </div>

                                        <AnimatePresence initial={false}>
                                            {isDiagnosticExpanded && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: "auto", opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    transition={{ duration: 0.2, ease: "easeInOut" }}
                                                    className="overflow-hidden flex flex-col min-h-0"
                                                >
                                                    <div className="flex-1 overflow-auto p-2.5 md:p-3 flex flex-col gap-4">
                                                        {hasError && (
                                                            <div className="relative pl-1">
                                                                <div className="absolute right-0 top-0">
                                                                    <CopyIconButton
                                                                        text={log.error ?? ''}
                                                                        className="p-1 rounded-md text-destructive/60 hover:text-destructive hover:bg-destructive/10 transition-colors"
                                                                        copyIconClassName="size-4"
                                                                        checkIconClassName="size-4"
                                                                    />
                                                                </div>
                                                                <p className="text-sm text-destructive whitespace-pre-wrap wrap-break-word pr-8 leading-relaxed">
                                                                    {log.error}
                                                                </p>
                                                            </div>
                                                        )}

                                                        {hasMultipleAttempts && (
                                                            <div className="flex flex-col gap-2">
                                                                {log.attempts!.map((attempt, idx) => (
                                                                    <div
                                                                        key={idx}
                                                                        className={cn(
                                                                            "text-xs p-2.5 rounded-xl border transition-colors flex flex-col gap-2",
                                                                            attempt.status === 'success'
                                                                                ? "bg-primary/5 border-primary/20 hover:bg-primary/10"
                                                                                : "bg-destructive/5 border-destructive/20 hover:bg-destructive/10"
                                                                        )}
                                                                    >
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="font-semibold text-foreground">
                                                                                {attempt.channel_name}
                                                                            </span>
                                                                            <span className="text-muted-foreground">
                                                                                ({attempt.model_name})
                                                                            </span>
                                                                            <span className="ml-auto text-muted-foreground tabular-nums font-mono">
                                                                                {formatDuration(attempt.duration)}
                                                                            </span>
                                                                        </div>
                                                                        {attempt.msg && (
                                                                            <div className="text-destructive/90 pl-2 border-l-2 border-destructive/30 text-[11px] leading-relaxed">
                                                                                {attempt.msg}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                )}
                                <div className="flex-1 min-h-0 overflow-hidden">
                                                                                                                                    <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        downloadMessagesAsFiles(log);
                                                    }}
                                                    className="p-1.5 rounded-lg hover:bg-muted/70 transition-colors group"
                                                    title={t('downloadMessages')}
                                                >
                                                    <Download className="size-4 text-muted-foreground group-hover:text-primary" />
                                                </button>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-full min-h-0">
                                        <div className="flex flex-col rounded-2xl border border-border bg-muted/30 overflow-hidden min-h-0">
                                            <div className="flex items-center gap-2 px-3 md:px-4 py-2.5 md:py-3 border-b border-border bg-muted/50 shrink-0">
                                                <Send className="size-4 text-green-500" />
                                                <span className="text-sm font-medium text-card-foreground">{t('requestContent')}</span>
                                                <Badge variant="secondary" className="ml-auto text-xs">
                                                    {log.input_tokens.toLocaleString()} {t('tokens')}
                                                </Badge>
                                            </div>
                                            <div className="flex-1 overflow-auto min-h-0">
                                                <DeferredJsonContent content={log.request_content} fallbackText={t('noRequestContent')} />
                                            </div>
                                        </div>
                                        <div className="flex flex-col rounded-2xl border border-border bg-muted/30 overflow-hidden min-h-0 relative">
                                            <div className="flex items-center gap-2 px-3 md:px-4 py-2.5 md:py-3 border-b border-border bg-muted/50 shrink-0">
                                                <MessageSquare className="size-4 text-purple-500" />
                                                <span className="text-sm font-medium text-card-foreground">{t('responseContent')}</span>
                                                <Badge variant="secondary" className="ml-auto text-xs">
                                                    {log.output_tokens.toLocaleString()} {t('tokens')}
                                                </Badge>
                                                {/* <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        downloadMessagesAsFiles(log);
                                                    }}
                                                    className="p-1.5 rounded-lg hover:bg-muted/70 transition-colors group"
                                                    title={t('downloadMessages')}
                                                >
                                                    <Download className="size-4 text-muted-foreground group-hover:text-primary" />
                                                </button> */}
                                            </div>
                                            <div className="flex-1 overflow-auto min-h-0">
                                                <DeferredJsonContent content={log.response_content} fallbackText={t('noResponseContent')} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            )}
                        </MorphingDialogDescription>

                        <div className="flex flex-wrap items-center gap-3 md:gap-4 pt-4 mt-auto text-xs text-muted-foreground shrink-0">
                            <div className="flex items-center gap-1.5">
                                <Clock className="size-3.5" style={{ color: brandColor }} />
                                <span className="tabular-nums">{formatTime(log.time)}</span>
                            </div>
                            <div className="flex items-center gap-1.5 min-w-0">
                                <Network className="size-3.5 text-cyan-500" />
                                <span className="tabular-nums truncate" title={log.client_ip || '-'}>
                                    IP: {log.client_ip || '-'}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Zap className="size-3.5 text-amber-500" />
                                <span>{t('firstTokenTime')}: {formatDuration(log.ftut)}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Cpu className="size-3.5 text-blue-500" />
                                <span>{t('totalTime')}: {formatDuration(log.use_time)}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <DollarSign className="size-3.5 text-emerald-500" />
                                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                    {t('cost')}: {Number(log.cost).toFixed(6)}
                                </span>
                            </div>
                        </div>
                    </MorphingDialogContent>
                </MorphingDialogContainer>
            </MorphingDialog>
        </TooltipProvider>
    );
}
