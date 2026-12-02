import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import {join} from "node:path";

interface Reserva {
    sku: string;
    reservado: number;
    restante: number;
}

interface ClienteInventario extends grpc.Client {
    Reservar(
        solicitud: {sku: string; cantidad: number},
        opciones: grpc.CallOptions,
        callback: (error: grpc.ServiceError | null, respuesta: Reserva) => void
    ): grpc.ClientUnaryCall;
}

const definicion = protoLoader.loadSync(join(__dirname, "../proto/inventario.proto"), {
    keepCase: true,
    defaults: true
});
const paquete = grpc.loadPackageDefinition(definicion) as any;
const cliente: ClienteInventario = new paquete.inventario.Inventario(
    process.env.INVENTARIO_GRPC ?? "localhost:50051",
    grpc.credentials.createInsecure()
);

export const HTTP_DE: Partial<Record<grpc.status, number>> = {
    [grpc.status.INVALID_ARGUMENT]: 400,
    [grpc.status.NOT_FOUND]: 404,
    [grpc.status.FAILED_PRECONDITION]: 409,
    [grpc.status.UNAVAILABLE]: 503,
    [grpc.status.DEADLINE_EXCEEDED]: 504
};

export function reservar(sku: string, cantidad: number, timeoutMs: number): Promise<Reserva> {
    return new Promise((resolve, reject) => {
        cliente.Reservar({sku, cantidad}, {deadline: Date.now() + timeoutMs}, (error, respuesta) => {
            if (error) reject(error);
            else resolve(respuesta);
        });
    });
}
