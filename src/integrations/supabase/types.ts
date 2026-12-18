export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      avaliacoes: {
        Row: {
          id: string
          barraca_id: string
          quem: string
          nota: number
          comentario: string
          sessao: string
          mesa_id: string | null
          criado_em: string
        }
        Insert: {
          id?: string
          barraca_id: string
          quem: string
          nota: number
          comentario?: string
          sessao?: string
          mesa_id?: string | null
          criado_em?: string
        }
        Update: {
          id?: string
          barraca_id?: string
          quem?: string
          nota?: number
          comentario?: string
          sessao?: string
          mesa_id?: string | null
          criado_em?: string
        }
        Relationships: []
      }
      barracas: {
        Row: {
          regras: Json
          ativa: boolean
          limite_conta: number | null
          permite_pagar_final: boolean
          servico_percentual: number
          chave_pix: string
          cidade: string
          criado_em: string
          id: string
          nome: string
          pin: string
          slug: string
          updated_at: string
          whatsapp_suporte: string
        }
        Insert: {
          regras?: Json
          ativa?: boolean
          limite_conta?: number | null
          permite_pagar_final?: boolean
          servico_percentual?: number
          chave_pix?: string
          cidade?: string
          criado_em?: string
          id?: string
          nome: string
          pin?: string
          slug: string
          updated_at?: string
          whatsapp_suporte?: string
        }
        Update: {
          regras?: Json
          ativa?: boolean
          limite_conta?: number | null
          permite_pagar_final?: boolean
          servico_percentual?: number
          chave_pix?: string
          cidade?: string
          criado_em?: string
          id?: string
          nome?: string
          pin?: string
          slug?: string
          updated_at?: string
          whatsapp_suporte?: string
        }
        Relationships: []
      }
      eventos_uso: {
        Row: {
          id: string
          barraca_id: string
          sessao: string
          tipo: string
          mesa_id: string | null
          detalhe: string
          criado_em: string
        }
        Insert: {
          id?: string
          barraca_id: string
          sessao: string
          tipo: string
          mesa_id?: string | null
          detalhe?: string
          criado_em?: string
        }
        Update: {
          id?: string
          barraca_id?: string
          sessao?: string
          tipo?: string
          mesa_id?: string | null
          detalhe?: string
          criado_em?: string
        }
        Relationships: []
      }
      garcons: {
        Row: {
          barraca_id: string
          chave_pix: string
          criado_em: string
          id: string
          nome: string
          updated_at: string
        }
        Insert: {
          barraca_id: string
          chave_pix?: string
          criado_em?: string
          id?: string
          nome: string
          updated_at?: string
        }
        Update: {
          barraca_id?: string
          chave_pix?: string
          criado_em?: string
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "garcons_barraca_id_fkey"
            columns: ["barraca_id"]
            isOneToOne: false
            referencedRelation: "barracas"
            referencedColumns: ["id"]
          },
        ]
      }
      itens_pedido: {
        Row: {
          criado_em: string
          custo: number | null
          id: string
          nome_produto: string
          pedido_id: string
          preco: number
          produto_id: string | null
          quantidade: number
          updated_at: string
        }
        Insert: {
          criado_em?: string
          custo?: number | null
          id?: string
          nome_produto: string
          pedido_id: string
          preco?: number
          produto_id?: string | null
          quantidade?: number
          updated_at?: string
        }
        Update: {
          criado_em?: string
          custo?: number | null
          id?: string
          nome_produto?: string
          pedido_id?: string
          preco?: number
          produto_id?: string | null
          quantidade?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "itens_pedido_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_pedido_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      liberacoes_mesa: {
        Row: {
          barraca_id: string
          criado_em: string
          id: string
          liberada_em: string
          mesa_id: string
          updated_at: string
        }
        Insert: {
          barraca_id: string
          criado_em?: string
          id?: string
          liberada_em?: string
          mesa_id: string
          updated_at?: string
        }
        Update: {
          barraca_id?: string
          criado_em?: string
          id?: string
          liberada_em?: string
          mesa_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "liberacoes_mesa_barraca_id_fkey"
            columns: ["barraca_id"]
            isOneToOne: false
            referencedRelation: "barracas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "liberacoes_mesa_mesa_id_fkey"
            columns: ["mesa_id"]
            isOneToOne: false
            referencedRelation: "mesas"
            referencedColumns: ["id"]
          },
        ]
      }
      mesas: {
        Row: {
          barraca_id: string
          criado_em: string
          id: string
          numero: number
          tem_qrcode: boolean
          updated_at: string
        }
        Insert: {
          barraca_id: string
          criado_em?: string
          id?: string
          numero: number
          tem_qrcode?: boolean
          updated_at?: string
        }
        Update: {
          barraca_id?: string
          criado_em?: string
          id?: string
          numero?: number
          tem_qrcode?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mesas_barraca_id_fkey"
            columns: ["barraca_id"]
            isOneToOne: false
            referencedRelation: "barracas"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          liberado_em: string | null
          preparo_em: string | null
          pronto_em: string | null
          entregue_em: string | null
          encerrado_em: string | null
          movido_em: string | null
          barraca_id: string
          criado_em: string
          fechamento_solicitado_em: string | null
          forma_pagamento: string
          na_conta: boolean
          garcom_id: string | null
          gorjeta: number
          id: string
          mesa_id: string
          origem: string
          pago: boolean
          pago_em: string | null
          status: string
          total: number
          updated_at: string
        }
        Insert: {
          liberado_em?: string | null
          preparo_em?: string | null
          pronto_em?: string | null
          entregue_em?: string | null
          encerrado_em?: string | null
          movido_em?: string | null
          barraca_id: string
          criado_em?: string
          fechamento_solicitado_em?: string | null
          forma_pagamento?: string
          na_conta?: boolean
          garcom_id?: string | null
          gorjeta?: number
          id?: string
          mesa_id: string
          origem?: string
          pago?: boolean
          pago_em?: string | null
          status?: string
          total?: number
          updated_at?: string
        }
        Update: {
          liberado_em?: string | null
          preparo_em?: string | null
          pronto_em?: string | null
          entregue_em?: string | null
          encerrado_em?: string | null
          movido_em?: string | null
          barraca_id?: string
          criado_em?: string
          fechamento_solicitado_em?: string | null
          forma_pagamento?: string
          na_conta?: boolean
          garcom_id?: string | null
          gorjeta?: number
          id?: string
          mesa_id?: string
          origem?: string
          pago?: boolean
          pago_em?: string | null
          status?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_barraca_id_fkey"
            columns: ["barraca_id"]
            isOneToOne: false
            referencedRelation: "barracas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_garcom_id_fkey"
            columns: ["garcom_id"]
            isOneToOne: false
            referencedRelation: "garcons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_mesa_id_fkey"
            columns: ["mesa_id"]
            isOneToOne: false
            referencedRelation: "mesas"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          barraca_id: string
          categoria: string
          custo: number | null
          criado_em: string
          descricao: string
          disponivel: boolean
          id: string
          nome: string
          opcoes: Json
          ordem: number
          preco: number
          updated_at: string
          vegano: boolean
          vegetariano: boolean
        }
        Insert: {
          barraca_id: string
          categoria?: string
          custo?: number | null
          criado_em?: string
          descricao?: string
          disponivel?: boolean
          id?: string
          nome: string
          opcoes?: Json
          ordem?: number
          preco?: number
          updated_at?: string
          vegano?: boolean
          vegetariano?: boolean
        }
        Update: {
          barraca_id?: string
          categoria?: string
          custo?: number | null
          criado_em?: string
          descricao?: string
          disponivel?: boolean
          id?: string
          nome?: string
          opcoes?: Json
          ordem?: number
          preco?: number
          updated_at?: string
          vegano?: boolean
          vegetariano?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "produtos_barraca_id_fkey"
            columns: ["barraca_id"]
            isOneToOne: false
            referencedRelation: "barracas"
            referencedColumns: ["id"]
          },
        ]
      }
      servicos: {
        Row: {
          movido_em: string | null
          barraca_id: string
          criado_em: string
          forma: string
          garcom_id: string | null
          id: string
          mesa_id: string | null
          situacao: string
          updated_at: string
          valor: number
        }
        Insert: {
          movido_em?: string | null
          barraca_id: string
          criado_em?: string
          forma?: string
          garcom_id?: string | null
          id?: string
          mesa_id?: string | null
          situacao?: string
          updated_at?: string
          valor: number
        }
        Update: {
          movido_em?: string | null
          barraca_id?: string
          criado_em?: string
          forma?: string
          garcom_id?: string | null
          id?: string
          mesa_id?: string | null
          situacao?: string
          updated_at?: string
          valor?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
