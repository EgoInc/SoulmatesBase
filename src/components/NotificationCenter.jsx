import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Bell,
  Check,
  CheckCheck,
  Archive,
  AlertTriangle,
  TrendingUp,
  Shield,
  Clock,
  Award,
  FileText,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";

const NOTIFICATION_ICONS = {
  case_assigned: FileText,
  case_escalated: TrendingUp,
  appeal_filed: FileText,
  urgent_case: AlertTriangle,
  risk_alert: Shield,
  system_alert: AlertTriangle,
  mention: Bell,
  deadline_approaching: Clock,
  case_resolved: CheckCheck,
  training_reminder: Award,
  kpi_milestone: Award
};

const PRIORITY_COLORS = {
  urgent: 'bg-red-100 border-red-300',
  high: 'bg-orange-100 border-orange-300',
  medium: 'bg-blue-100 border-blue-300',
  low: 'bg-gray-100 border-gray-300'
};

export default function NotificationCenter({ userId }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications', userId],
    queryFn: async () => {
      const notifs = await base44.entities.Notification.filter({ 
        user_id: userId,
        archived: false 
      });
      return notifs.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    },
    enabled: !!userId,
    refetchInterval: 5000
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId) => {
      await base44.entities.Notification.update(notificationId, {
        read: true,
        read_at: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['notifications']);
    }
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      const unreadIds = notifications.filter(n => !n.read).map(n => n.id);
      await Promise.all(
        unreadIds.map(id => 
          base44.entities.Notification.update(id, {
            read: true,
            read_at: new Date().toISOString()
          })
        )
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['notifications']);
    }
  });

  const archiveMutation = useMutation({
    mutationFn: async (notificationId) => {
      await base44.entities.Notification.update(notificationId, {
        archived: true
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['notifications']);
    }
  });

  const handleNotificationClick = (notification) => {
    if (!notification.read) {
      markAsReadMutation.mutate(notification.id);
    }
    if (notification.action_url) {
      navigate(notification.action_url);
      setOpen(false);
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;
  const urgentCount = notifications.filter(n => n.priority === 'urgent' && !n.read).length;

  const getTimeAgo = (date) => {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    if (seconds < 60) return 'только что';
    if (seconds < 3600) return `${Math.floor(seconds / 60)} мин назад`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} ч назад`;
    return `${Math.floor(seconds / 86400)} д назад`;
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="relative">
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <Badge 
              className={`absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center p-0 ${
                urgentCount > 0 ? 'bg-red-500' : 'bg-purple-500'
              }`}
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div>
            <h3 className="font-semibold">Уведомления</h3>
            {unreadCount > 0 && (
              <p className="text-xs text-gray-500">{unreadCount} непрочитанных</p>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => markAllAsReadMutation.mutate()}
              disabled={markAllAsReadMutation.isPending}
            >
              <CheckCheck className="w-4 h-4 mr-1" />
              Все
            </Button>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto">
          <AnimatePresence>
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <Bell className="w-12 h-12 mb-2" />
                <p className="text-sm">Нет уведомлений</p>
              </div>
            ) : (
              notifications.map((notification) => {
                const Icon = NOTIFICATION_ICONS[notification.type] || Bell;
                const isUrgent = notification.priority === 'urgent';
                const isUnread = !notification.read;

                return (
                  <motion.div
                    key={notification.id}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -100 }}
                    className={`border-b hover:bg-gray-50 transition-colors ${
                      isUnread ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div className="flex gap-3 p-3">
                      <div className={`p-2 rounded-lg ${
                        isUrgent ? 'bg-red-100' : 
                        notification.priority === 'high' ? 'bg-orange-100' :
                        'bg-blue-100'
                      }`}>
                        <Icon className={`w-4 h-4 ${
                          isUrgent ? 'text-red-600' :
                          notification.priority === 'high' ? 'text-orange-600' :
                          'text-blue-600'
                        }`} />
                      </div>

                      <div 
                        className="flex-1 cursor-pointer"
                        onClick={() => handleNotificationClick(notification)}
                      >
                        <div className="flex items-start justify-between mb-1">
                          <p className={`text-sm font-medium ${isUnread ? 'text-gray-900' : 'text-gray-600'}`}>
                            {notification.title}
                          </p>
                          {isUnread && (
                            <div className="w-2 h-2 rounded-full bg-blue-600 mt-1" />
                          )}
                        </div>
                        <p className="text-xs text-gray-600 line-clamp-2">
                          {notification.message}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-xs text-gray-400">
                            {getTimeAgo(notification.created_date)}
                          </span>
                          {notification.priority === 'urgent' && (
                            <Badge className="bg-red-100 text-red-700 text-xs">
                              Срочно
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        {isUnread && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              markAsReadMutation.mutate(notification.id);
                            }}
                            className="h-6 w-6 p-0"
                          >
                            <Check className="w-3 h-3" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            archiveMutation.mutate(notification.id);
                          }}
                          className="h-6 w-6 p-0"
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </div>

        {notifications.length > 0 && (
          <div className="px-4 py-2 border-t">
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                navigate('/Notifications');
                setOpen(false);
              }}
            >
              Все уведомления
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}