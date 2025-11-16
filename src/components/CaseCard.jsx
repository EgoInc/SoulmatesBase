import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Shield,
  FileText,
  AlertTriangle,
  Eye,
  CreditCard,
  UserCheck,
  AlertOctagon,
  Clock
} from "lucide-react";

const CASE_TYPE_ICONS = {
  coach_application: FileText,
  user_report: AlertTriangle,
  content_review: Eye,
  payment_dispute: CreditCard,
  kyc_verification: UserCheck,
  safety_incident: AlertOctagon
};

const PRIORITY_COLORS = {
  low: "border-l-blue-500 bg-blue-50",
  medium: "border-l-yellow-500 bg-yellow-50",
  high: "border-l-orange-500 bg-orange-50",
  urgent: "border-l-red-500 bg-red-50"
};

const STATUS_COLORS = {
  open: "bg-blue-100 text-blue-700",
  in_review: "bg-purple-100 text-purple-700",
  awaiting_info: "bg-yellow-100 text-yellow-700",
  resolved: "bg-green-100 text-green-700",
  escalated: "bg-red-100 text-red-700",
  appealed: "bg-orange-100 text-orange-700"
};

export default function CaseCard({ caseItem, onView, onAssign, showAssign = true }) {
  const Icon = CASE_TYPE_ICONS[caseItem.type] || Shield;
  
  const getTimeInQueue = () => {
    const now = new Date();
    const created = new Date(caseItem.created_date);
    const hours = Math.floor((now - created) / (1000 * 60 * 60));
    return hours;
  };

  const getSLAStatus = () => {
    if (!caseItem.sla_deadline) return null;
    
    const now = new Date();
    const deadline = new Date(caseItem.sla_deadline);
    const hoursLeft = Math.floor((deadline - now) / (1000 * 60 * 60));
    
    if (hoursLeft < 0) return { status: "overdue", color: "text-red-600", label: "Просрочено" };
    if (hoursLeft < 4) return { status: "urgent", color: "text-orange-600", label: `${hoursLeft}ч` };
    return { status: "ok", color: "text-gray-600", label: `${hoursLeft}ч` };
  };

  const slaStatus = getSLAStatus();
  const hoursInQueue = getTimeInQueue();

  return (
    <Card 
      className={`hover:shadow-lg transition-all cursor-pointer border-l-4 ${PRIORITY_COLORS[caseItem.priority]}`}
      onClick={() => onView && onView(caseItem)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4 flex-1">
            <div className={`p-3 rounded-lg ${
              caseItem.priority === "urgent" ? "bg-red-100" :
              caseItem.priority === "high" ? "bg-orange-100" :
              caseItem.priority === "medium" ? "bg-yellow-100" :
              "bg-blue-100"
            }`}>
              <Icon className={`w-6 h-6 ${
                caseItem.priority === "urgent" ? "text-red-600" :
                caseItem.priority === "high" ? "text-orange-600" :
                caseItem.priority === "medium" ? "text-yellow-600" :
                "text-blue-600"
              }`} />
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <h3 className="font-semibold">{caseItem.type.replace('_', ' ')}</h3>
                <Badge className={`${caseItem.priority === "urgent" ? "bg-red-100 text-red-700" : 
                                   caseItem.priority === "high" ? "bg-orange-100 text-orange-700" :
                                   caseItem.priority === "medium" ? "bg-yellow-100 text-yellow-700" :
                                   "bg-blue-100 text-blue-700"}`}>
                  {caseItem.priority}
                </Badge>
                <Badge className={STATUS_COLORS[caseItem.status]}>
                  {caseItem.status}
                </Badge>
              </div>

              <p className="text-sm text-gray-700 mb-2 line-clamp-2">
                {caseItem.description || `${caseItem.object_type} ${caseItem.object_id?.slice(0, 8)}`}
              </p>

              <div className="flex items-center gap-4 text-xs text-gray-500 flex-wrap">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {hoursInQueue}ч в очереди
                </span>
                {slaStatus && (
                  <span className={`flex items-center gap-1 ${slaStatus.color}`}>
                    <AlertTriangle className="w-3 h-3" />
                    SLA: {slaStatus.label}
                  </span>
                )}
                {caseItem.assigned_to && (
                  <Badge variant="outline" className="text-xs">
                    Назначено
                  </Badge>
                )}
              </div>

              {caseItem.policy_tags && caseItem.policy_tags.length > 0 && (
                <div className="flex gap-1 mt-2 flex-wrap">
                  {caseItem.policy_tags.map((tag, idx) => (
                    <Badge key={idx} variant="secondary" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          {showAssign && !caseItem.assigned_to && caseItem.status === "open" && onAssign && (
            <Button
              onClick={(e) => {
                e.stopPropagation();
                onAssign(caseItem.id);
              }}
              size="sm"
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
            >
              Взять
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}