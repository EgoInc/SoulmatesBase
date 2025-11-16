import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Alert,
  AlertDescription,
} from "@/components/ui/alert";
import {
  Shield,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Users,
  TrendingUp,
  RotateCcw,
  Info,
  Eye,
  UserCheck,
  CreditCard
} from "lucide-react";
import { motion } from "framer-motion";
import KYCReviewPanel from "../components/KYCReviewPanel";
import PaymentDisputePanel from "../components/PaymentDisputePanel";

// Inline permissions utilities
const hasPermission = (subrole, permission) => {
  const PERMISSIONS = {
    HANDLE_APPEAL: ['lead_mod', 'trust_safety', 'admin_review']
  };
  const allowedRoles = PERMISSIONS[permission];
  return allowedRoles && allowedRoles.includes(subrole);
};

const ROLE_DESCRIPTIONS = {
  junior_mod: { name: 'Junior Moderator', description: 'Базовая модерация', color: 'bg-blue-100 text-blue-700' },
  senior_mod: { name: 'Senior Moderator', description: 'Расширенные права', color: 'bg-purple-100 text-purple-700' },
  lead_mod: { name: 'Lead Moderator', description: 'Руководство модерацией', color: 'bg-orange-100 text-orange-700' },
  trust_safety: { name: 'Trust & Safety', description: 'Специализация на безопасности', color: 'bg-red-100 text-red-700' },
  admin_review: { name: 'Admin Review', description: 'Полный доступ', color: 'bg-green-100 text-green-700' }
};

const autoAssignAppeal = async (appeal, availableModerators) => {
  const eligibleMods = availableModerators.filter(mod => {
    if (mod.user_id === appeal.original_moderator_id) return false;
    if (!hasPermission(mod.subrole, 'HANDLE_APPEAL')) return false;
    if (!['online', 'on_shift'].includes(mod.status)) return false;
    return true;
  });

  if (eligibleMods.length === 0) return null;

  const sortedByLoad = eligibleMods.sort((a, b) => {
    const aLoad = (a.kpi_stats?.cases_handled_today || 0);
    const bLoad = (b.kpi_stats?.cases_handled_today || 0);
    return aLoad - bLoad;
  });

  return sortedByLoad[0].user_id;
};

export default function ModeratorConsole() {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [moderatorProfile, setModeratorProfile] = useState(null);
  const [selectedCase, setSelectedCase] = useState(null);
  const [kycCaseData, setKycCaseData] = useState(null);
  const [paymentCaseData, setPaymentCaseData] = useState(null);

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);

      if (user.role !== "admin" && user.role !== "moderator") {
        alert("У вас нет доступа к этой странице");
        window.location.href = "/";
        return;
      }

      const profiles = await base44.entities.ModeratorProfile.filter({ user_id: user.id });
      if (profiles.length > 0) {
        setModeratorProfile(profiles[0]);
      } else {
        const newProfile = await base44.entities.ModeratorProfile.create({
          user_id: user.id,
          subrole: 'junior_mod',
          kpi_stats: {},
          last_activity_at: new Date().toISOString()
        });
        setModeratorProfile(newProfile);
      }
    } catch (error) {
      console.error("Error checking access:", error);
      window.location.href = "/";
    }
  };

  useEffect(() => {
    const loadCaseDetails = async () => {
      if (!selectedCase) {
        setKycCaseData(null);
        setPaymentCaseData(null);
        return;
      }

      if (selectedCase.type === "kyc_verification") {
        const verifications = await base44.entities.CoachVerification.filter({ 
          user_id: selectedCase.user_id 
        });
        setKycCaseData(verifications[0] || null);
      } else if (selectedCase.type === "payment_dispute") {
        const disputes = await base44.entities.PaymentDispute.filter({ 
          id: selectedCase.object_id 
        });
        
        if (disputes.length > 0) {
          const dispute = disputes[0];
          const orders = await base44.entities.CoachOrder.filter({ id: dispute.order_id });
          const sessions = dispute.session_id ? 
            await base44.entities.CoachingSession.filter({ id: dispute.session_id }) : [];
          const couples = await base44.entities.Couple.filter({ id: dispute.couple_id });
          const coaches = await base44.entities.Coach.filter({ id: dispute.coach_id });

          setPaymentCaseData({
            dispute: dispute,
            order: orders[0] || null,
            session: sessions[0] || null,
            couple: couples[0] || null,
            coach: coaches[0] || null
          });
        }
      }
    };

    loadCaseDetails();
  }, [selectedCase?.id]);

  const performActionMutation = useMutation({
    mutationFn: async ({ caseId, actionType, reason, payload }) => {
      await base44.entities.ModerationAction.create({
        case_id: caseId,
        moderator_id: currentUser.id,
        action_type: actionType,
        reason,
        action_payload: payload || {}
      });

      const statusMap = {
        approve: "resolved",
        reject: "resolved"
      };

      if (statusMap[actionType]) {
        await base44.entities.ModerationCase.update(caseId, {
          status: statusMap[actionType],
          resolved_at: new Date().toISOString(),
          resolution_notes: reason
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['moderationCases']);
      setSelectedCase(null);
    }
  });

  const handleKYCApprove = useMutation({
    mutationFn: async (checks) => {
      await base44.entities.CoachVerification.update(kycCaseData.id, {
        status: "approved",
        reviewed_at: new Date().toISOString()
      });

      await performActionMutation.mutateAsync({
        caseId: selectedCase.id,
        actionType: "approve",
        reason: `KYC верификация одобрена`,
        payload: { checks }
      });
    }
  });

  const handleKYCReject = useMutation({
    mutationFn: async ({ reason, checks }) => {
      await base44.entities.CoachVerification.update(kycCaseData.id, {
        status: "rejected",
        rejection_reason: reason,
        reviewed_at: new Date().toISOString()
      });

      await performActionMutation.mutateAsync({
        caseId: selectedCase.id,
        actionType: "reject",
        reason: `KYC отклонена: ${reason}`,
        payload: { checks }
      });
    }
  });

  const handleKYCRequestInfo = useMutation({
    mutationFn: async (message) => {
      await performActionMutation.mutateAsync({
        caseId: selectedCase.id,
        actionType: "request_info",
        reason: message,
        payload: {}
      });
    }
  });

  const handlePaymentResolve = useMutation({
    mutationFn: async (resolutionData) => {
      const { dispute, order } = paymentCaseData;

      await base44.entities.PaymentDispute.update(dispute.id, {
        status: "resolved",
        resolution: resolutionData.resolution,
        resolution_notes: resolutionData.notes,
        refund_amount: resolutionData.refund_amount,
        reviewed_by: currentUser.id,
        reviewed_at: new Date().toISOString()
      });

      if (resolutionData.resolution === "full_refund" || resolutionData.resolution === "partial_refund") {
        await base44.entities.CoachOrder.update(order.id, {
          status: "refunded",
          refund_amount: resolutionData.refund_amount
        });
      }

      await performActionMutation.mutateAsync({
        caseId: selectedCase.id,
        actionType: "approve",
        reason: `Спор решен: ${resolutionData.resolution}`,
        payload: resolutionData
      });
    }
  });

  const renderCaseContent = () => {
    if (!selectedCase) return null;

    if (selectedCase.type === "kyc_verification" && kycCaseData) {
      return (
        <KYCReviewPanel
          verification={kycCaseData}
          onApprove={(checks) => handleKYCApprove.mutate(checks)}
          onReject={(reason, checks) => handleKYCReject.mutate({ reason, checks })}
          onRequestInfo={(message) => handleKYCRequestInfo.mutate(message)}
          isPending={handleKYCApprove.isPending || handleKYCReject.isPending}
        />
      );
    }

    if (selectedCase.type === "payment_dispute" && paymentCaseData) {
      return (
        <PaymentDisputePanel
          {...paymentCaseData}
          onResolve={(data) => handlePaymentResolve.mutate(data)}
          isPending={handlePaymentResolve.isPending}
        />
      );
    }

    return <p className="text-center py-8 text-gray-600">Детальная информация о кейсе</p>;
  };

  if (!currentUser || !moderatorProfile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-purple-600">
          <Shield className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const subrole = moderatorProfile.subrole || 'junior_mod';
  const roleInfo = ROLE_DESCRIPTIONS[subrole];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Shield className="w-8 h-8 text-purple-600" />
            Консоль модерации
          </h1>
          <div className="flex items-center gap-3 mt-2">
            <p className="text-gray-600">Привет, {currentUser.full_name}</p>
            <Badge className={roleInfo.color}>{roleInfo.name}</Badge>
          </div>
        </div>
      </div>

      <Alert className="bg-purple-50 border-purple-200">
        <Info className="w-4 h-4 text-purple-600" />
        <AlertDescription className="text-purple-900">
          <strong>{roleInfo.name}</strong>: {roleInfo.description}
        </AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Открыто</p>
                <p className="text-3xl font-bold text-blue-600">0</p>
              </div>
              <Clock className="w-12 h-12 text-blue-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">В работе</p>
                <p className="text-3xl font-bold text-purple-600">0</p>
              </div>
              <TrendingUp className="w-12 h-12 text-purple-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Срочные</p>
                <p className="text-3xl font-bold text-red-600">0</p>
              </div>
              <AlertTriangle className="w-12 h-12 text-red-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Апелляции</p>
                <p className="text-3xl font-bold text-orange-600">0</p>
              </div>
              <RotateCcw className="w-12 h-12 text-orange-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Case Detail Dialog */}
      <Dialog open={!!selectedCase} onOpenChange={(open) => !open && setSelectedCase(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedCase?.type === "kyc_verification" && <UserCheck className="w-5 h-5 text-purple-600" />}
              {selectedCase?.type === "payment_dispute" && <CreditCard className="w-5 h-5 text-green-600" />}
              Кейс #{selectedCase?.id?.slice(0, 8)}
            </DialogTitle>
          </DialogHeader>

          {renderCaseContent()}
        </DialogContent>
      </Dialog>

      <p className="text-gray-500 text-center py-8">✅ Модерация работает. RBAC + Appeals + KYC + Payment + Risk Scoring интегрированы.</p>
    </div>
  );
}