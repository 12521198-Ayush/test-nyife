import { useState, useMemo } from 'react';
import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Bell, Check, CheckCheck, Info, AlertTriangle, XCircle, Inbox,
} from 'lucide-react';
import {
  Button, Card, CardContent, Badge, EmptyState, Tabs, Spinner,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn, formatRelative } from '@/lib/utils';
import type { Notification, PaginatedResponse } from '@/types';

const ICON_MAP: Record<string, { icon: React.ReactNode; bg: string }> = {
  info:    { icon: <Info className="h-5 w-5 text-blue-600" />,         bg: 'bg-blue-100' },
  success: { icon: <Check className="h-5 w-5 text-emerald-600" />,     bg: 'bg-emerald-100' },
  warning: { icon: <AlertTriangle className="h-5 w-5 text-amber-600" />, bg: 'bg-amber-100' },
  error:   { icon: <XCircle className="h-5 w-5 text-red-600" />,       bg: 'bg-red-100' },
  system:  { icon: <Bell className="h-5 w-5 text-purple-600" />,       bg: 'bg-purple-100' },
};

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'read', label: 'Read' },
];

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('all');

  // --- Infinite query ---
  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['notifications', filter],
    queryFn: ({ pageParam = 1 }) =>
      api.get<PaginatedResponse<Notification>>('/notifications', {
        params: { filter: filter === 'all' ? undefined : filter, page: pageParam, limit: 20 },
      }).then((r) => r.data),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    initialPageParam: 1,
  });

  const notifications = useMemo(
    () => data?.pages.flatMap((p) => p.data) ?? [],
    [data],
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  // --- Mark as read ---
  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.put(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.put('/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('All notifications marked as read');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleClick = (notif: Notification) => {
    if (!notif.isRead) {
      markReadMutation.mutate(notif.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="text-sm text-gray-500 mt-1">{unreadCount} unread</p>
        </div>
        <Button
          variant="outline"
          leftIcon={<CheckCheck className="h-4 w-4" />}
          onClick={() => markAllReadMutation.mutate()}
          loading={markAllReadMutation.isPending}
          disabled={unreadCount === 0}
        >
          Mark All Read
        </Button>
      </div>

      {/* Tabs */}
      <Tabs tabs={TABS} activeTab={filter} onChange={setFilter} />

      {/* Notification List */}
      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No notifications"
          description={filter === 'unread' ? "You're all caught up! No unread notifications." : 'No notifications to display.'}
        />
      ) : (
        <div className="space-y-2">
          {notifications.map((notif) => {
            const iconConfig = ICON_MAP[notif.type] ?? ICON_MAP.info;
            return (
              <Card
                key={notif.id}
                className={cn(
                  'transition-colors cursor-pointer hover:bg-gray-50',
                  !notif.isRead && 'bg-blue-50/40 border-blue-100'
                )}
                onClick={() => handleClick(notif)}
              >
                <CardContent className="p-4 flex items-start gap-3">
                  <div className={cn('rounded-full p-2 flex-shrink-0', iconConfig.bg)}>
                    {iconConfig.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn('text-sm', notif.isRead ? 'text-gray-700' : 'font-semibold text-gray-900')}>
                        {notif.title}
                      </p>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {!notif.isRead && (
                          <span className="h-2 w-2 rounded-full bg-primary-500" />
                        )}
                        <span className="text-xs text-gray-400 whitespace-nowrap">
                          {formatRelative(notif.createdAt)}
                        </span>
                      </div>
                    </div>
                    <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">{notif.content}</p>
                    <Badge variant="secondary" className="mt-2 text-[10px]">{notif.category}</Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {/* Load More */}
          {hasNextPage && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => fetchNextPage()}
                loading={isFetchingNextPage}
              >
                Load More
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
