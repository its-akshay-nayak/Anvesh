FROM ghcr.io/berriai/litellm:main-stable

WORKDIR /app
COPY config.yaml /app/config.yaml

# Railway injects PORT at runtime
ENV PORT=8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:${PORT}/health/liveliness || exit 1

CMD ["sh", "-c", "litellm --config /app/config.yaml --port ${PORT:-8080} --num_workers 2"]
