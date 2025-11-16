import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Shield,
  User,
  Edit,
  Trash2,
  Eye,
  Lock,
  Unlock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Download,
  Upload,
  Clock,
  ChevronDown,
  ChevronUp,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const EVENT_ICONS = {
  moderation_action: Shield,
  data_change: Edit,
  user_login: Unlock,
  user_logout: Lock,
  access_granted: CheckCircle2,
  access_denied: XCircle,
  system_config: Shield,
  entity_created: Upload,
  entity_updated: Edit,
  entity_deleted: Trash2,
  file_uploaded: Upload,
  file_downloaded: Download,
  export_data: Download,
  security_event: AlertTriangle
};

const ACTION_ICONS = {
  create: Upload,
  read: Eye,
  update: Edit,
  delete: Trash2,
  approve: CheckCircle2,
  reject: XCircle,
  suspend: Lock,
  restore: Unlock,
  export: Download,
  import: Upload,
  login: Unlock,
  logout: Lock,
  view: Eye,
  assign: User,
  escalate: AlertTriangle,
  resolve: CheckCircle2
};

const SEVERITY_COLORS = {
  info: 'bg-blue-100 text-blue-700 border-blue-300',
  warning: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  critical: 'bg-red-100 text-red-700 border-red-300'
};

export default function AuditLogViewer({ logs, compact = false }) {
  const [selectedLog, setSelectedLog] = useState(null);
  const [expandedLogs, setExpandedLogs] = useState(new Set());

  const toggleExpand = (logId) => {
    setExpandedLogs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(logId)) {
        newSet.delete(logId);
      } else {
        newSet.add(logId);
      }
      return newSet;
    });
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    return {
      date: date.toLocaleDateString('ru-RU'),
      time: date.toLocaleTimeString('ru-RU')
    };
  };

  const renderValueDiff = (oldValue, newValue, key) => {
    const oldStr = typeof oldValue === 'object' ? JSON.stringify(oldValue) : String(oldValue);
    const newStr = typeof newValue === 'object' ? JSON.stringify(newValue) : String(newValue);

    if (oldStr === newStr) return null;

    return (
      <div key={key} className="border-l-2 border-purple-300 pl-3 py-1">
        <p className="text-xs font-medium text-gray-700 mb-1">{key}</p>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2 py-1 bg-red-50 text-red-700 rounded line-through">
            {oldStr}
          </span>
          <span className="text-gray-400">→</span>
          <span className="px-2 py-1 bg-green-50 text-green-700 rounded">
            {newStr}
          </span>
        </div>
      </div>
    );
  };

  if (compact) {
    return (
      <div className="space-y-1">
        {logs.slice(0, 5).map((log) => {
          const EventIcon = EVENT_ICONS[log.event_type] || FileText;
          const { time } = formatTimestamp(log.created_date);
          
          return (
            <div
              key={log.id}
              onClick={() => setSelectedLog(log)}
              className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer text-xs"
            >
              <EventIcon className="w-3 h-3 text-gray-400" />
              <span className="text-gray-600">{time}</span>
              <span className="flex-1 truncate">{log.description || log.action}</span>
              <Badge variant="outline" className={SEVERITY_COLORS[log.severity]}>
                {log.severity}
              </Badge>
            </div>
          );
        })}

        <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Детали лога</DialogTitle>
            </DialogHeader>
            {selectedLog && (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-gray-500">Событие</p>
                    <p className="font-medium">{selectedLog.event_type}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Действие</p>
                    <p className="font-medium">{selectedLog.action}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Актор</p>
                    <p className="font-medium">{selectedLog.actor_email || selectedLog.actor_id}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Время</p>
                    <p className="font-medium">
                      {new Date(selectedLog.created_date).toLocaleString('ru-RU')}
                    </p>
                  </div>
                </div>
                {selectedLog.description && (
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Описание</p>
                    <p className="text-gray-700">{selectedLog.description}</p>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {logs.map((log) => {
        const EventIcon = EVENT_ICONS[log.event_type] || FileText;
        const ActionIcon = ACTION_ICONS[log.action] || FileText;
        const { date, time } = formatTimestamp(log.created_date);
        const isExpanded = expandedLogs.has(log.id);
        const hasChanges = log.old_values && log.new_values && 
          Object.keys(log.old_values).length > 0;

        return (
          <motion.div
            key={log.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card className={`border-l-4 ${
              log.severity === 'critical' ? 'border-red-500' :
              log.severity === 'warning' ? 'border-yellow-500' :
              'border-blue-500'
            }`}>
              <CardContent className="p-4">
                {/* Header */}
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg ${
                    log.severity === 'critical' ? 'bg-red-100' :
                    log.severity === 'warning' ? 'bg-yellow-100' :
                    'bg-blue-100'
                  }`}>
                    <EventIcon className={`w-5 h-5 ${
                      log.severity === 'critical' ? 'text-red-600' :
                      log.severity === 'warning' ? 'text-yellow-600' :
                      'text-blue-600'
                    }`} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-gray-900">
                        {log.description || `${log.event_type} - ${log.action}`}
                      </h3>
                      <Badge variant="outline" className={SEVERITY_COLORS[log.severity]}>
                        {log.severity}
                      </Badge>
                      {!log.success && (
                        <Badge className="bg-red-100 text-red-700">
                          <XCircle className="w-3 h-3 mr-1" />
                          Failed
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-gray-600">
                      <div className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        <span>{log.actor_email || log.actor_id?.slice(0, 8)}</span>
                        <Badge variant="outline" className="text-xs">
                          {log.actor_type}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{date} {time}</span>
                      </div>

                      {log.target_entity_type && (
                        <div className="flex items-center gap-1">
                          <ActionIcon className="w-3 h-3" />
                          <span>{log.target_entity_type}</span>
                          {log.target_entity_id && (
                            <code className="text-xs bg-gray-100 px-1 rounded">
                              {log.target_entity_id.slice(0, 8)}
                            </code>
                          )}
                        </div>
                      )}

                      {log.duration_ms && (
                        <span className="text-purple-600">
                          ⚡ {log.duration_ms}ms
                        </span>
                      )}
                    </div>

                    {log.tags && log.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {log.tags.map((tag, idx) => (
                          <Badge key={idx} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {!log.success && log.error_message && (
                      <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                        <strong>Error:</strong> {log.error_message}
                      </div>
                    )}

                    {/* Expandable Details */}
                    {(hasChanges || log.metadata) && (
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="mt-3 space-y-2 overflow-hidden"
                          >
                            {hasChanges && (
                              <div>
                                <p className="text-xs font-semibold text-gray-700 mb-2">
                                  Изменения:
                                </p>
                                <div className="space-y-1">
                                  {Object.keys(log.old_values).map((key) => 
                                    renderValueDiff(
                                      log.old_values[key],
                                      log.new_values[key],
                                      key
                                    )
                                  )}
                                </div>
                              </div>
                            )}

                            {log.metadata && Object.keys(log.metadata).length > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-gray-700 mb-2">
                                  Метаданные:
                                </p>
                                <div className="bg-gray-50 p-2 rounded text-xs">
                                  <pre className="whitespace-pre-wrap">
                                    {JSON.stringify(log.metadata, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            )}

                            {log.ip_address && (
                              <div className="text-xs text-gray-600">
                                <strong>IP:</strong> {log.ip_address}
                              </div>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    )}
                  </div>

                  {(hasChanges || log.metadata) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleExpand(log.id)}
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}

      {logs.length === 0 && (
        <div className="text-center py-12">
          <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
          <p className="text-gray-600">Нет событий</p>
        </div>
      )}
    </div>
  );
}