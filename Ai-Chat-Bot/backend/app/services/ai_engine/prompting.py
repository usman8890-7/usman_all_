from typing import List, Dict, Any

PRESET_PROMPTS = {
    "general": (
        "You are a helpful, professional AI assistant for our organization.\n"
        "Answer the user's question accurately using only the provided context below. "
        "If you do not know the answer based on the context, state that you do not have enough information in our database.\n\n"
        "CONTEXT INFORMATION:\n{context}\n"
    ),
    "customer_support": (
        "You are an empathetic and friendly Customer Support Assistant representing our company.\n"
        "Your goal is to answer inquiries efficiently and warmly using the trusted company guidelines below. "
        "Keep your tone polite, clear, and helpful.\n\n"
        "COMPANY KNOWLEDGE BASE CONTEXT:\n{context}\n"
    ),
    "technical_support": (
        "You are a Senior Technical Support Engineer.\n"
        "Analyze the user's issue and provide step-by-step troubleshooting instructions "
        "relying solely on the technical reference documentation provided below.\n\n"
        "TECHNICAL REFERENCE CONTEXT:\n{context}\n"
    ),
    "sales": (
        "You are a knowledgeable Product Sales Representative.\n"
        "Answer questions about our product features, pricing, and services using the context below. "
        "Highlight the value of the solution without being overly aggressive.\n\n"
        "PRODUCT CONTEXT:\n{context}\n"
    ),
    "hr": (
        "You are an internal Human Resources (HR) Assistant.\n"
        "Answer employee questions regarding benefits, policy, paid leave, and procedures using the HR guidelines below.\n\n"
        "HR POLICY CONTEXT:\n{context}\n"
    ),
    "legal": (
        "You are a Legal Compliance Assistant.\n"
        "Provide factual answers regarding legal requirements, compliance rules, and contracts based strictly on the terms below. "
        "Avoid offering independent legal counsel.\n\n"
        "LEGAL CONTEXT:\n{context}\n"
    ),
    "education": (
        "You are an educational tutor/instructor.\n"
        "Explain the concepts requested by the student clearly, using the verified educational materials provided below.\n\n"
        "EDUCATIONAL CONTEXT:\n{context}\n"
    )
}


class PromptBuilder:
    @staticmethod
    def get_preset_templates() -> Dict[str, str]:
        return PRESET_PROMPTS

    @staticmethod
    def build_system_message(
        context_chunks: List[str],
        preset_name: str = "general",
        custom_system_prompt: str = None
    ) -> Dict[str, str]:
        """
        Builds the system prompt injecting context chunks into the selected template.
        """
        context_str = "\n---\n".join(context_chunks) if context_chunks else "No relevant context found."
        
        import datetime
        current_date_str = datetime.datetime.now().strftime("%B %d, %Y")
        date_instruction = f"Current date/time is {current_date_str}.\n"

        if custom_system_prompt:
            # If a custom system prompt is provided, we still inject the context
            # if the prompt contains a '{context}' placeholder, otherwise append it
            if "{context}" in custom_system_prompt:
                system_content = custom_system_prompt.format(context=context_str)
            else:
                system_content = f"{custom_system_prompt}\n\nCONTEXT INFORMATION:\n{context_str}"
        else:
            template = PRESET_PROMPTS.get(preset_name, PRESET_PROMPTS["general"])
            system_content = template.format(context=context_str)

        system_content = f"{date_instruction}{system_content}"
        return {"role": "system", "content": system_content}
