import { buildSystemInstruction } from './botPrompt.js';

const BOOKING_TOOL = {
  functionDeclarations: [
    {
      name: "confirm_booking",
      description: "CHỈ gọi hàm này khi khách muốn ĐẶT BÀN MỚI và ĐÃ CUNG CẤP ĐỦ 5 thông tin bắt buộc (Tên, SĐT, Ngày, Giờ, Số khách) VÀ khách ĐÃ XÁC NHẬN ĐỒNG Ý chốt đặt bàn (nhắn 'XÁC NHẬN', 'CONFIRM', 'đúng', 'ok', 'chuẩn', 'yes', 'chính xác'). Tuyệt đối không tự ý gọi khi khách chưa xác nhận hoặc khi khách muốn đổi lịch đơn cũ.",
      parameters: {
        type: "OBJECT",
        properties: {
          customer_name: {
            type: "STRING",
            description: "Tên của khách hàng"
          },
          phone_number: {
            type: "STRING",
            description: "Số điện thoại đã làm sạch (10 chữ số bắt đầu bằng 0 cho VN, hoặc có dấu + cho quốc tế)"
          },
          booking_date: {
            type: "STRING",
            description: "Ngày đặt bàn theo định dạng YYYY-MM-DD hoặc DD/MM/YYYY"
          },
          booking_time: {
            type: "STRING",
            description: "Giờ đặt bàn theo định dạng HH:mm (ví dụ 19:00, 12:30)"
          },
          guest_count: {
            type: "INTEGER",
            description: "Số lượng khách (số người)"
          },
          notes: {
            type: "STRING",
            description: "Yêu cầu đặc biệt (sinh nhật, dị ứng, vị trí ngồi...). Nếu không có thì để rỗng."
          }
        },
        required: ["customer_name", "phone_number", "booking_date", "booking_time", "guest_count"]
      }
    },
    {
      name: "reschedule_booking",
      description: "CHỈ gọi hàm này khi khách ĐÃ CÓ ĐƠN ĐẶT BÀN TRƯỚC ĐÓ và khách NÊU RÕ THÔNG SỐ MỚI CỤ THỂ muốn thay đổi (giờ đến mới, ngày mới, hoặc số lượng khách mới). TUYỆT ĐỐI KHÔNG tự bịa giờ mới nếu khách không nói rõ giờ đến mới, và KHÔNG gọi khi khách xin ngồi lại lâu hơn hoặc thương lượng thời lượng dùng bữa.",
      parameters: {
        type: "OBJECT",
        properties: {
          reservation_id: {
            type: "STRING",
            description: "Mã ID đơn đặt bàn hiện có của khách hàng (lấy từ thông tin đơn hiện có)"
          },
          new_time: {
            type: "STRING",
            description: "Giờ đến mới cụ thể do khách yêu cầu (ví dụ 20:00, 20:30). Nếu khách chỉ đổi số người hoặc ngày mà giữ nguyên giờ cũ, hãy điền lại giờ cũ của đơn."
          },
          new_date: {
            type: "STRING",
            description: "Ngày đặt bàn mới (định dạng DD/MM/YYYY hoặc YYYY-MM-DD), chỉ điền nếu khách muốn đổi ngày"
          },
          guest_count: {
            type: "INTEGER",
            description: "Số lượng khách mới, chỉ điền nếu khách muốn đổi số người"
          },
          notes: {
            type: "STRING",
            description: "Lý do hoặc ghi chú dời lịch của khách"
          }
        },
        required: ["reservation_id", "new_time"]
      }
    },
    {
      name: "cancel_booking",
      description: "CHỈ gọi hàm này khi khách ĐÃ CÓ ĐƠN ĐẶT BÀN TRƯỚC ĐÓ và khách nhắn tin yêu cầu HUỶ ĐẶT BÀN (ví dụ: bận đột xuất, không đến được, muốn huỷ đơn).",
      parameters: {
        type: "OBJECT",
        properties: {
          reservation_id: {
            type: "STRING",
            description: "Mã ID đơn đặt bàn hiện có của khách hàng"
          },
          reason: {
            type: "STRING",
            description: "Lý do khách báo huỷ bàn (nếu khách có chia sẻ, nếu không có thì để rỗng)"
          }
        },
        required: ["reservation_id"]
      }
    },
    {
      name: "handoff_to_human",
      description: "Gọi hàm này khi: (1) Khách hỏi kiểm tra tình trạng bàn trống ('còn bàn không?') và ĐÃ cung cấp ĐỦ CẢ 3 THÔNG TIN: Ngày, Giờ cụ thể và Số lượng khách (KHÔNG gọi nếu khách chưa nói giờ cụ thể — hãy hỏi giờ trước!); HOẶC (2) Gặp tình huống ngoại lệ/phức tạp vượt ngoài phạm vi Bot (xin ngồi lại lâu hơn giờ rời bàn, khiếu nại, không hài lòng, câu hỏi chính sách ngoài Kho Tri Thức). KHÔNG gọi cho câu hỏi thông thường về menu, giá, gửi xe, giờ mở cửa, Halal hay khi khách chủ động đặt bàn mới.",
      parameters: {
        type: "OBJECT",
        properties: {
          reason: {
            type: "STRING",
            description: "Tóm tắt ngắn gọn lý do cần nhân viên hỗ trợ trực tiếp"
          }
        },
        required: ["reason"]
      }
    }
  ]
};

// Biến đếm xoay vòng (Round-Robin) giữa các API Key
let keyRotationIndex = 0;

/**
 * Thu thập danh sách tất cả Gemini API Keys được cấu hình
 * Hỗ trợ:
 * - GEMINI_API_KEY="key1,key2,key3" (ngăn cách bằng dấu phẩy)
 * - GEMINI_API_KEY_1, GEMINI_API_KEY_2, GEMINI_API_KEY_3...
 */
export function getGeminiApiKeys() {
  const rawKeys = [
    process.env.GEMINI_API_KEY || '',
    process.env.GEMINI_API_KEY_1 || '',
    process.env.GEMINI_API_KEY_2 || '',
    process.env.GEMINI_API_KEY_3 || '',
    process.env.GEMINI_API_KEY_4 || '',
  ];

  const keys = [];
  for (const raw of rawKeys) {
    const parts = raw.split(',').map(k => k.trim()).filter(Boolean);
    for (const k of parts) {
      if (!keys.includes(k)) {
        keys.push(k);
      }
    }
  }
  return keys;
}

/**
 * Gọi Gemini API với System Instruction, History, Tool Declaration và cơ chế Xoay tua Key (Key Rotation + Failover)
 */
export async function generateChatReply({ history = [], userMessage, customPrompt = '', activeReservationContext = '', menuContext = '' }) {
  const apiKeys = getGeminiApiKeys();

  if (apiKeys.length === 0) {
    throw new Error('Chưa cấu hình GEMINI_API_KEY trong .env.local');
  }

  let systemInstruction = buildSystemInstruction(customPrompt, menuContext);
  if (activeReservationContext) {
    systemInstruction += '\n\n' + activeReservationContext;
  }

  // Chuẩn bị payload contents
  const contents = [...history];
  if (userMessage) {
    contents.push({
      role: 'user',
      parts: [{ text: userMessage }]
    });
  }

  // Chỉ cung cấp tool reschedule_booking và cancel_booking khi khách ĐÃ CÓ đơn đặt bàn hiện có trong DB
  const hasActiveReservation = Boolean(activeReservationContext && activeReservationContext.trim());
  const availableDeclarations = hasActiveReservation
    ? BOOKING_TOOL.functionDeclarations
    : BOOKING_TOOL.functionDeclarations.filter(fn => fn.name !== 'reschedule_booking' && fn.name !== 'cancel_booking');

  const payload = {
    systemInstruction: {
      parts: [{ text: systemInstruction }]
    },
    contents: contents,
    tools: [{ functionDeclarations: availableDeclarations }],
    generationConfig: {
      temperature: 0.2, // Giữ độ chính xác cao, không bịa chuyện
      topP: 0.8,
      maxOutputTokens: 4096,
      thinkingConfig: {
        thinkingBudget: 0 // Tắt thinking nội tâm để dành 100% token cho câu trả lời, phản hồi siêu tốc và không bao giờ bị cắt cụt câu
      }
    }
  };

  const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  // Ưu tiên từ model cao nhất xuống thấp; chỉ hạ model khi cả 2 key đều lỗi/quá tải/hết quota ở model cao
  const fallbackCandidates = [
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-2.5-flash',
  ];
  // Đưa gemini-3.8-flash lên đầu trước gemini-3.5-flash vì 3.8 cao hơn và ổn định hơn
  const modelsToTry = [...new Set([
    ...(primaryModel === 'gemini-3.5-flash' ? ['gemini-3.8-flash', 'gemini-3.5-flash'] : [primaryModel]),
    ...fallbackCandidates,
  ])];

  const callModelWithKey = async (model, key, timeoutMs = 5500) => {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  };

  // Xác định vị trí key bắt đầu theo Round-Robin để chia đều tải
  const startIdx = keyRotationIndex % apiKeys.length;
  keyRotationIndex = (keyRotationIndex + 1) % apiKeys.length;

  let data = null;
  let lastError = null;
  const invalidKeys = new Set();

  // Duyệt theo MODEL TRƯỚC (từ cao xuống thấp), mỗi model thử xoay tua qua các API Key còn hợp lệ.
  // Lưu ý: Quota 429 của Google tính THEO TỪNG MODEL (không phải theo Key), nên gặp 429 ở 1 model
  // phải tiếp tục thử model khác trên cùng Key chứ KHÔNG bỏ qua Key!
  outerLoop:
  for (const model of modelsToTry) {
    for (let i = 0; i < apiKeys.length; i++) {
      const currentKeyIdx = (startIdx + i) % apiKeys.length;
      const currentKey = apiKeys[currentKeyIdx];
      if (invalidKeys.has(currentKey)) continue;

      const maskedKey = `${currentKey.slice(0, 8)}...${currentKey.slice(-4)}`;
      try {
        const resData = await callModelWithKey(model, currentKey);
        if (!resData.error) {
          data = resData;
          break outerLoop;
        }

        lastError = resData.error;
        const status = resData.error.code || resData.error.status;
        console.warn(`[Gemini Rotation] Model ${model} | Key #${currentKeyIdx + 1} (${maskedKey}) lỗi (${status}): ${resData.error.message}`);

        // Chỉ đánh dấu bỏ qua Key nếu bản thân API Key không hợp lệ / bị khóa (403, API_KEY_INVALID)
        if (
          resData.error.code === 403 ||
          (resData.error.message && /API key not valid|API_KEY_INVALID/i.test(resData.error.message))
        ) {
          invalidKeys.add(currentKey);
        }
      } catch (networkErr) {
        const isTimeout = networkErr?.name === 'AbortError';
        lastError = { message: isTimeout ? `Timeout (${model})` : networkErr.message };
        console.warn(`[Gemini Rotation] Model ${model} | Key #${currentKeyIdx + 1} (${maskedKey}) ${isTimeout ? 'timeout -> chuyển tiếp' : 'lỗi mạng: ' + networkErr.message}`);
        if (isTimeout) break; // Nếu model đang treo toàn cầu, chuyển ngay sang model kế tiếp thay vì đợi timeout ở Key thứ 2
      }
    }
  }

  if (!data || data.error) {
    const errObj = data?.error || lastError;
    console.error('All Gemini API Keys failed:', errObj);
    throw new Error(`Gemini API Error: ${errObj?.message || JSON.stringify(errObj)}`);
  }

  const candidate = data.candidates?.[0];
  if (!candidate || !candidate.content?.parts?.length) {
    return {
      text: "Dạ, em chào anh/chị! Em là lễ tân của nhà hàng L'Entrecôte Social Meating, em có thể giúp gì cho anh/chị hôm nay ạ?\n———\nHello! I am the receptionist at L'Entrecôte Social Meating, how may I assist you today?"
    };
  }

  // Kiểm tra xem candidate có gọi Function Tool không
  for (const part of candidate.content.parts) {
    if (part.functionCall) {
      return {
        functionCall: {
          name: part.functionCall.name,
          args: part.functionCall.args
        }
      };
    }
  }

  // Nếu là text thông thường — chuẩn hóa dấu " | " (nếu AI lỡ dùng) sang xuống dòng "———"
  let replyText = candidate.content.parts.map(p => p.text || '').join('\n').trim();
  replyText = replyText.replace(/(?<!\d{2}:\d{2})\s+\|\s+(?=[A-Z])/g, '\n———\n');
  return { text: replyText };
}
