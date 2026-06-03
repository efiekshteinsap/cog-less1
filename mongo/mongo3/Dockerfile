FROM mongo:latest

RUN mkdir -p /etc/mongo /etc/ssl

COPY --chown=mongodb:mongodb shared/keyfile /etc/mongo/keyfile
COPY --chown=mongodb:mongodb shared/ca.crt /etc/ssl/ca.crt
COPY --chown=mongodb:mongodb shared/mongod.conf /etc/mongo/mongod.conf
COPY --chown=mongodb:mongodb mongo3/mongo.pem /etc/ssl/mongo.pem

RUN chmod 400 /etc/mongo/keyfile \
    && chmod 600 /etc/ssl/mongo.pem \
    && chmod 644 /etc/ssl/ca.crt \
    && chmod 644 /etc/mongo/mongod.conf
	